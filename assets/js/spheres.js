/* CPU-rendered spheres. Surface maps are generated once, then sampled at
   changing longitudes. Positions and light directions use +z toward the eye. */
(() => {
  'use strict';

  const TAU = 2 * Math.PI;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => x * x * (3 - 2 * x);
  const blend = (a, b, t) => a + (b - a) * t;

  // Sampling in Cartesian coordinates keeps the maps continuous over the poles
  // and across the longitude seam. All four worlds have deterministic surfaces.
  const grid = new Float32Array(32768);
  let seed = 12039;
  for (let i = 0; i < grid.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grid[i] = seed / 4294967296;
  }
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const a = smooth(x - i), b = smooth(y - j), c = smooth(z - k);
    const u = i & 31, v = (i + 1) & 31;
    const s = (j & 31) << 5, t = ((j + 1) & 31) << 5;
    const m = (k & 31) << 10, n = ((k + 1) & 31) << 10;
    return blend(
      blend(blend(grid[m+s+u], grid[m+s+v], a), blend(grid[m+t+u], grid[m+t+v], a), b),
      blend(blend(grid[n+s+u], grid[n+s+v], a), blend(grid[n+t+u], grid[n+t+v], a), b), c);
  }
  function terrain(x, y, z) {
    return .54 * noise(x,y,z) + .27 * noise(2.1*x+2,2.1*y,2.1*z)
         + .13 * noise(4.3*x,4.3*y+7,4.3*z) + .06 * noise(9*x,9*y,9*z+5);
  }

  // Local x points toward increasing longitude, y toward the north pole.
  // Store stellar texture as an intensity offset. The center-to-limb color
  // gradient is applied in screen space, independently of the rotating spots.
  const spots = [
    [.42,.42,.074], [.55,.39,.038], [-.72,.22,.054], [-.66,.16,.030],
    [-1.88,-.31,.080], [-2.02,-.35,.035], [-2.67,.36,.047], [2.57,.51,.061],
    [1.35,-.46,.064], [1.49,-.42,.042]
  ].map(([lon,lat,r]) => [Math.sin(lon)*Math.cos(lat), Math.sin(lat),
                          Math.cos(lon)*Math.cos(lat), 2/(r*r)]);
  function photosphere(x,y,z) {
    let d = 41*(noise(65*x,65*y,65*z)-.5) + 29*(noise(26*x,26*y,26*z)-.5)
          + 23*(noise(8*x,8*y,8*z)-.5);
    for (let s = 0; s < spots.length; s++) {
      const p = spots[s], q = (1 - x*p[0] - y*p[1] - z*p[2]) * p[3];
      if (q < 5) d += 14 - 16*q/5 - 93*Math.exp(-q) - 52*Math.exp(-6*q);
    }
    return d;
  }

  function planet(key, x, y, z, lat, map, i) {
    const a = terrain(7*x, 7*y, 7*z), b = terrain(20*x,20*y,20*z);
    let r, g, blue;
    if (key === 'earth') {
      const height = .78*terrain(3*x+2,3*y,3*z) + .22*a;
      const land = smooth(clamp((height - .51)*42));
      const ice = clamp((Math.abs(y)+.13*(a-.5)-.91)*18);
      const cloud = clamp((terrain(5*x+1.8*a,10*y+2*a,5*z+1.3*a)-.49)*4.4);
      const white = Math.max(ice,cloud);
      const shore = clamp((height-.42)*11);
      r = blend(blend(10+20*a, 83+97*b, land), 250, white);
      g = blend(blend(49+74*a+38*shore, 113+63*b, land), 252, white);
      blue = blend(blend(113+112*a+23*shore, 75+49*b, land), 255, white);
      map[i+3] = 255*(1-land)*(1-white); // ocean glint mask
    } else if (key === 'mars') {
      const basalt = clamp((.44 - terrain(3*x,4*y+1,3*z))*7);
      const d = 101*(a-.5) + 58*(b-.5) - 57*basalt;
      const frost = clamp((Math.abs(y)+.06*(a-.5)-.967)*30);
      r = blend(227+d, 251, frost);
      g = blend(125+d*.88, 234, frost);
      blue = blend(84+d*.74, 216, frost);
    } else {
      // Curved cloud belts wrap around the oval storm.
      const dx = (x-.29)/.22, dy = (y+.24)/.119;
      const q = dx*dx + dy*dy;
      const eddy = z > 0 ? Math.exp(-.46*q) : 0;
      const v = lat + .058*(a-.5) + .025*(b-.5) + .025*Math.sin(5*x+14*y+2*z)
                   + .11*eddy*(dy+.4*dx);
      const belt = .42*Math.cos(14*v) + .22*Math.cos(32*v+1)
                 + .18*Math.sin(49*v+2) + .12*Math.cos(87*v);
      const pale = clamp(.61 + belt + .63*(a-.5) + .42*(b-.5) - .23*Math.abs(lat));
      const storm = z > 0 ? smooth(clamp((1.2-q)*1.8)) : 0;
      r = blend(153+94*pale, 208+38*(b-.5), storm);
      g = blend(90+141*pale, 101+50*(b-.5), storm);
      blue = blend(60+151*pale, 62+46*(b-.5), storm);
    }
    map[i] = r;
    map[i+1] = g;
    map[i+2] = blue;
  }

  function makeMap(key) {
    const sun = key === 'sun', width = sun ? 512 : 256, height = width/2;
    const map = sun ? new Float32Array(width*height) : new Uint8ClampedArray(width*height*4);
    for (let j = 0; j < height; j++) {
      const lat = Math.PI*(j/(height-1)-.5);
      const y = Math.sin(lat), ring = Math.cos(lat);
      for (let i = 0; i < width; i++) {
        const lon = i*TAU/width;
        const x = ring*Math.sin(lon), z = ring*Math.cos(lon), k = j*width+i;
        if (sun) map[k] = photosphere(x,y,z);
        else planet(key,x,y,z,lat,map,4*k);
      }
    }
    return {map,width,height};
  }

  // A small fixed set of size buckets avoids reallocating on fractional resizes.
  function resize(body, size) {
    const canvas = body.canvas;
    canvas.width = canvas.height = size;
    body.image = body.ctx.createImageData(size,size);
    const pixels = body.image.data;
    const data = body.data = new Float32Array(size*size*6);
    for (let j=0; j<size; j++) for (let i=0; i<size; i++) {
      const x = (2*i+1)/size-1, y = (2*j+1)/size-1, r2 = x*x+y*y;
      const k = j*size+i;
      if (r2 >= 1) continue;
      pixels[k*4+3] = 255*clamp((1-r2)*size*.35);
      data[k*6] = x;
      data[k*6+1] = y;
      data[k*6+2] = Math.sqrt(1-r2);
    }
    body.tilt = NaN;
  }

  // Rotate the surface normals into the body's frame. The stellar north pole
  // is (0, -sin(tilt), cos(tilt)), the same axis used to project the orbits.
  function project(body, tilt) {
    const {data,width,height,obliquity} = body;
    const s = Math.sin(tilt + obliquity), c = Math.cos(tilt + obliquity);
    for (let j=0; j<data.length; j+=6) {
      const x = data[j], y = data[j+1], z = data[j+2];
      if (!z) continue;
      const lat = Math.asin(Math.max(-1, Math.min(1,z*c-y*s)));
      const v = (lat/Math.PI+.5)*(height-1), row = Math.min(height-2, Math.floor(v));
      data[j+3] = (Math.atan2(-x, y*c+z*s)/TAU+1)*width;
      data[j+4] = row*width;
      data[j+5] = v-row;
    }
    body.tilt = tilt;
  }

  // A map of active regions shared by the short-wave views. Compute it
  // only when requested. The emitting regions rotate with the sunspots.
  function activityMap({width,height}) {
    const activity=new Float32Array(width*height);
    for (let j=0;j<height;j++) {
      const lat=Math.PI*(j/(height-1)-.5);
      const y=Math.sin(lat), ring=Math.cos(lat);
      for (let i=0;i<width;i++) {
        const lon=i*TAU/width, x=ring*Math.sin(lon), z=ring*Math.cos(lon);
        const field=terrain(5*x,5*y,5*z);
        let flux=.09+field*field*.64;
        for (const s of spots) {
          const d=1-x*s[0]-y*s[1]-z*s[2];
          if (d>.15) continue;
          const loop=Math.abs(d+.05*(field-.5)-.023);
          flux+=.92/(1+90*d)+.42/(1+loop*loop*48000);
        }
        activity[j*width+i]=flux*(.4+1.18*noise(39*x,39*y,39*z));
      }
    }
    return activity;
  }

  // Illustrative, separately stretched exposures. The same rotating map
  // supplies cloud cover, surface contrast and latitude in all bands.
  function planetBand(out,i,band,key,light,dot,lat,lon,edge,r,g,b) {
    const earth=key==='earth', giant=key==='jupiter';
    const polar=clamp((lat-.54)*3);
    const oval=giant ? clamp(1-12*Math.abs(lat-.76+.05*Math.sin(lon))) : 0;
    if (band==='xray') {
      const aurora=oval*(.75+.25*Math.cos(3*lon));
      out[i]=3+80*aurora; out[i+1]=6+196*aurora; out[i+2]=14+295*aurora;
    } else if (band==='uv') {
      const haze=edge**3*(earth ? .55 : .22);
      const reflectance=earth ? .35+b/500 : giant ? .14+g/410 : .06+b/620;
      const f=light*reflectance+haze+oval;
      out[i]=112*f; out[i+1]=88*f+92*f*f; out[i+2]=6+305*f;
    } else if (band==='nir') {
      // Dark water, reflective land. In Jupiter's methane band the upper
      // haze, equatorial clouds and high storm stand out above darker belts.
      const high=.72*polar+.65*clamp(1-lat*8)+.64*clamp((r-g-60)/45);
      const f=light*(earth ? r/179 : giant ? .06+.28*(g/230)**3+high : r/242);
      out[i]=299*f; out[i+1]=47*f+141*f*f; out[i+2]=8+86*f+63*f*f;
    } else {
      // Thermal emission persists on the night side. Cool cloud tops
      // contrast with warm land and deeper, warmer Jovian belts.
      const heat=earth ? .56+.24*dot+.12*r/255-.43*clamp((g-145)/110)-.23*polar :
                 giant ? .21+.40*(1-g/240)+.04*dot+.10*polar :
                 .41+.41*dot+.19*(1-r/255)-.25*polar;
      const f=clamp(heat*(1-.18*edge));
      out[i]=14+360*f; out[i+1]=4+300*f*f*f; out[i+2]=45+101*Math.sin(4.7*f)+75*f*f;
    }
  }

  function paint(body, time, lx, ly, lz, band) {
    const {map, width, data, image, period, key} = body;
    const pixels = image.data, mask = width-1;
    const shift = width * ((time/period) % 1);
    const sun = key === 'sun', earth = key === 'earth';
    const short=sun && (band==='xray' || band==='uv');
    const activity=short && (body.activity ??= activityMap(body));
    const half = Math.max(.0001, Math.hypot(lx,ly,lz+1));
    for (let i=0,j=0; i<pixels.length; i+=4,j+=6) {
      if (!pixels[i+3]) continue;
      const z = data[j+2], edge = 1-z;
      const u = data[j+3]-shift, ui = Math.floor(u), a = u-ui, b = data[j+5];
      const p = data[j+4]+(ui & mask), q = data[j+4]+((ui+1) & mask);
      if (sun) {
        const d = blend(blend(map[p],map[q],a), blend(map[p+width],map[q+width],a), b);
        if (short) {
          const flux=blend(blend(activity[p],activity[q],a),blend(activity[p+width],activity[q+width],a),b);
          const f=flux*(1+.85*edge**3);
          if (band==='xray') {
            pixels[i]=8+100*f*f; pixels[i+1]=10+118*f; pixels[i+2]=30+204*f;
          } else {
            pixels[i]=65+106*f+.7*d; pixels[i+1]=18+78*f+.55*d;
            pixels[i+2]=133+132*f+1.8*d;
          }
          continue;
        }
        if (band!=='visible') {
          const f=.93-(band==='nir' ? .28 : .12)*edge+d*.004;
          pixels[i]=295*f; pixels[i+1]=(band==='nir'?206:152)*f;
          pixels[i+2]=(band==='nir'?142:78)*f;
          continue;
        }
        pixels[i]   = 291 - 51*edge + d;
        // Warm the limb as its luminance falls by about 60%.
        pixels[i+1] = 239 - 78*edge - 28*edge*edge + 1.42*d;
        pixels[i+2] = 184 - 38*edge - 88*edge*edge + 1.67*d;
        continue;
      }
      const dot = data[j]*lx+data[j+1]*ly+z*lz;
      const light = .014 + .986*Math.sqrt(Math.max(0,dot));
      const rim = edge*edge*edge*clamp((dot+.10)*4);
      const m = p*4, n = q*4, row = width*4;
      if (band!=='visible') {
        const lat=Math.abs((data[j+4]/width+b)*2/(body.height-1)-1);
        const red=blend(blend(map[m],map[n],a),blend(map[m+row],map[n+row],a),b);
        const green=blend(blend(map[m+1],map[n+1],a),blend(map[m+row+1],map[n+row+1],a),b);
        const blue=blend(blend(map[m+2],map[n+2],a),blend(map[m+row+2],map[n+row+2],a),b);
        planetBand(pixels,i,band,key,light,dot,lat,u*TAU/width,edge,red,green,blue);
        continue;
      }
      let glint = 0;
      if (earth && dot > 0) {
        const h = Math.min(1, (dot+z)/half);
        glint = map[m+3]*(.32*Math.pow(h,48));
      }
      for (let c=0; c<3; c++) {
        const color = blend(blend(map[m+c],map[n+c],a),
                            blend(map[m+row+c],map[n+row+c],a), b);
        pixels[i+c] = 3+c*c*1.7 + light*color + glint + rim*(earth ? 75+76*c : 24);
      }
    }
    body.ctx.putImageData(image,0,0);
  }

  // A cached two-scale bloom belongs only to the self-luminous star.
  function glow(band) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 640;
    const ctx = canvas.getContext('2d');
    function layer(r, stops) {
      const gradient = ctx.createRadialGradient(320,320,0,320,320,r);
      for (const [pos,color] of stops) gradient.addColorStop(pos,color);
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,640,640);
    }
    if (band!=='visible') {
      const tint={xray:'#57c5ff',uv:'#8c64ff',nir:'#fd663c',thermal:'#f42d53'}[band];
      layer(320, [[0,tint+'a0'],[.18,tint+'66'],[.22,tint+'33'],[.46,tint+'0d'],[1,tint+'00']]);
      layer(100, [[0,tint+'ff'],[.60,tint+'ab'],[.69,tint+'30'],[1,tint+'00']]);
      return canvas;
    }
    layer(320, [[0,'#ffbb72b0'],[.17,'#ffa44472'],[.26,'#ff8a303e'],
                [.45,'#ff7e221a'],[.73,'#ff762007'],[1,'#ff742000']]);
    layer(100, [[0,'#fff6d4'],[.58,'#ffdb8afa'],[.62,'#ffb047ae'],
                [.69,'#ff952438'],[1,'#ff862000']]);
    return canvas;
  }

  const bodies = {
    sun:     {period:26, obliquity:0},
    earth:   {period:19, obliquity:.40},
    mars:    {period:22, obliquity:-.36},
    jupiter: {period:13, obliquity:.05}
  };
  function draw(ctx,p,cx,cy,radius,time,tilt,dpr,band='visible') {
    if (!(radius > 0)) return;
    const key = p.b.surface, body = bodies[key], sun = key === 'sun';
    if (!body.canvas) {
      const canvas = document.createElement('canvas');
      Object.assign(body, makeMap(key), {key,canvas,ctx:canvas.getContext('2d')});
      if (sun) body.glows = {};
    }
    const size = Math.max(32, 16*Math.ceil(2*radius*Math.min(2,Math.max(1.5,dpr))/16));
    if (body.canvas.width !== size) resize(body,size);
    const dist = sun ? 1 : Math.hypot(p.x,p.y,p.z) || 1;
    const lx = sun ? 0 : -p.x/dist, ly = sun ? 0 : -p.y/dist, lz = sun ? 0 : -p.z/dist;
    if (body.band !== band || body.tilt !== tilt || body.time !== time ||
        body.lx !== lx || body.ly !== ly || body.lz !== lz) {
      if (body.tilt !== tilt) project(body,tilt);
      paint(body,time,lx,ly,lz,band);
      body.band = band;
      body.time = time;
      body.lx = lx; body.ly = ly; body.lz = lz;
    }
    if (sun) {
      const r = 5.3*radius;
      ctx.drawImage(body.glows[band] ??= glow(band),cx-r,cy-r,2*r,2*r);
    }
    ctx.drawImage(body.canvas,cx-radius,cy-radius,2*radius,2*radius);
  }
  window.Spheres = {draw};
})();
