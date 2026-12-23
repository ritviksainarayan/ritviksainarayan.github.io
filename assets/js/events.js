/* Schematic observing modes, driven by the same simulation clock as the orbits. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const BLUE = '#88d2ff', RED = '#ffa189', TEXT = '#bacadd';
  const clamp = x => Math.max(0, Math.min(1, x));

  function line(ctx, x, y, x2, y2, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function ring(ctx, x, y, radius, color, width = 1, fill = false) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  // The foreground star crosses the field in 30 simulated days. The planet
  // perturbs the declining side of that same event for about eight hours.
  // Distances for the lens calculation are in stellar Einstein radii.
  const companion = {x:.9712, y:-.9227, q:.001};
  const impact=.32, halfRange=1.1815;
  const planetPhase=9/14;
  const lensDuration=10;
  function binaryLens(sx, sy) {
    const {x:px, y:py, q} = companion;
    const images = [];
    function solve(x, y) {
      for (let i = 0; i < 20; ++i) {
        const dx=x-px, dy=y-py;
        const star=1/(x*x+y*y), planet=1/(dx*dx+dy*dy);
        const fx=x*(1-star)-q*dx*planet-sx, fy=y*(1-star)-q*dy*planet-sy;
        // Jacobian [[1+a, b], [b, 1-a]] of image -> source position.
        const a=(x*x-y*y)*star*star + q*(dx*dx-dy*dy)*planet*planet;
        const b=2*(x*y*star*star + q*dx*dy*planet*planet);
        const det=1-a*a-b*b;
        if (fx*fx+fy*fy < 1e-20) {
          if (!images.some(p => (x-p.x)**2+(y-p.y)**2 < 1e-12)) {
            images.push({x,y,flux:1/Math.abs(det)});
          }
          return;
        }
        x -= ((1-a)*fx-b*fy)/det;
        y -= ((1+a)*fy-b*fx)/det;
      }
    }
    // Seed Newton iteration with each mass's point-lens pair, accounting
    // for the host's deflection at the companion in the second pair.
    function pair(x,y,m,cx,cy) {
      const split = Math.sqrt(1 + 4*m/(x*x+y*y));
      for (const f of [(1+split)/2, (1-split)/2]) solve(cx+f*x, cy+f*y);
    }
    pair(sx,sy,1,0,0);
    const shift=1-1/(px*px+py*py);
    pair(sx-px*shift, sy-py*shift, q, px, py);
    return images;
  }

  function magnification(phase) {
    const source=(2*phase-1)*halfRange;
    return binaryLens(source,-impact).reduce((sum,image)=>sum+image.flux,0);
  }

  // Slow playback locally while the planet passes. The horizontal axis, the
  // star field and every exposure all use the same linear observation time.
  function observationTime(elapsed) {
    const span=.024, slowTime=1.25, speedTime=lensDuration-slowTime;
    const start=planetPhase-span, before=start*speedTime;
    const crossing=2*span*speedTime+slowTime;
    if (elapsed<before) return clamp(elapsed/speedTime);
    if (elapsed<before+crossing) return start+2*span*(elapsed-before)/crossing;
    return clamp((elapsed-slowTime)/speedTime);
  }

  function bloom(ctx,x,y,r,stops) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    for (const [f,c] of stops) g.addColorStop(f,c);
    ctx.fillStyle=g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function sourceStar(ctx,x,y,r,strength) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const radius=r*(.55+.65*strength);
    bloom(ctx,x,y,radius,[[0,'#fffcdf'],[.13,'#fff5cde8'],[.28,'#ffdf8a82'],
      [.55,'#ffdc8528'],[1,'#f7b76800']]);
    ctx.translate(x,y);
    ctx.scale(1,.70);
    ctx.rotate(-.09);
    for (let i=0;i<32;i++) {
      const major=i%8===0;
      const length=radius*(major?1.12:i%4===0?.84:.34+.34*Math.abs(Math.sin(i*7.6)));
      const width=radius*(major?.032:.016);
      ctx.fillStyle=major?'#fffbdfcf':'#fff8d666';
      ctx.beginPath();
      ctx.moveTo(0,-width);ctx.lineTo(length,0);ctx.lineTo(0,width);
      ctx.fill();
      ctx.rotate(TAU/32);
    }
    ctx.restore();
    ring(ctx,x,y,radius*.145,'#fffef1',0,true);
  }

  // Keep the actual foreground pair almost unresolved against the distant
  // source. The inset uses the same projected direction at a larger scale.
  function lensScene(ctx,env,phase,flux) {
    const {w,h,bodies,draw,font}=env;
    const stacked=w<520 && h>235;
    const radius=Math.max(8,Math.min(96,stacked ? h*.258 : h*.387, w*(stacked ? .235 : .189)));
    const span=Math.min(w*.9,620);
    const offset=phase-.5;
    const sourceX=w/2-(stacked?0:span*.205), sourceY=h*(stacked ? .18 : .42);
    const travel=stacked?Math.min(w*.52,184):span*.37;
    const fieldX=sourceX+offset*travel;
    const fieldY=sourceY+Math.min(16,h*.079);
    const ix=stacked?w/2+offset*travel*.55:w/2+span*(.219+.135*offset);
    const iy=h*(stacked ? .687 : .52);
    const bright=clamp((flux-1.2)/2.04);
    ctx.save();

    // A translucent field of view links the unresolved point to the inset.
    const toward=Math.atan2(iy-fieldY,ix-fieldX);
    const spread=Math.asin(Math.min(1,radius/Math.hypot(ix-fieldX,iy-fieldY)));
    const aperture=5;
    ctx.beginPath();
    for (const sign of [-1,1]) {
      const angle=toward+sign*(Math.PI/2+spread);
      const vx=Math.cos(angle),vy=Math.sin(angle);
      if (sign===-1) ctx.moveTo(fieldX+aperture*vx,fieldY+aperture*vy);
      ctx.lineTo(ix+radius*vx,iy+radius*vy);
      if (sign===1) ctx.lineTo(fieldX+aperture*vx,fieldY+aperture*vy);
    }
    ctx.closePath();
    const beam=ctx.createLinearGradient(fieldX,fieldY,ix,iy);
    beam.addColorStop(0,'#91bff216');beam.addColorStop(1,'#91bff205');
    ctx.fillStyle=beam;ctx.fill();
    ctx.strokeStyle='#aeccea36';ctx.lineWidth=.8;ctx.stroke();
    ring(ctx,fieldX,fieldY,aperture,'#c0d9ef77',.8);
    ring(ctx,fieldX+1,fieldY+.4,.88,'#ffbd8f88',0,true);
    ring(ctx,fieldX-1.7,fieldY-.8,.48,'#efddc364',0,true);
    sourceStar(ctx,sourceX,sourceY,Math.min(33,h*.114),bright);

    // Reuse the stellar and planetary textures inside the circular inset.
    ctx.save();
    ring(ctx,ix,iy,radius,'#07111f',0,true);
    ctx.clip();
    bloom(ctx,ix+radius*.16,iy-radius*.12,radius*1.48,
      [[0,'#1a2a40'],[.62,'#0b1524'],[1,'#060d18']]);
    const sx=ix+radius*.33, sy=iy+radius*.125;
    const dx=-radius*.81, dy=-radius*.36;
    const px=sx+dx, py=sy+dy;
    const sr=radius*.196, pr=radius*.091;
    ctx.setLineDash([1.5,4]);
    ctx.beginPath();
    ctx.arc(sx,sy,Math.hypot(dx,dy),Math.PI-.78,Math.PI+1.08);
    ctx.lineWidth=1;ctx.strokeStyle='#ffd5a86b';ctx.stroke();
    ctx.setLineDash([]);
    draw({b:bodies[0],x:0,y:0,z:0},sx,sy,sr);
    bloom(ctx,sx,sy,sr*3.2,[[0,'#ff723077'],[.34,'#fa470888'],[1,'#e6340000']]);
    draw({b:bodies[3],x:dx,y:dy,z:-radius*.92},px,py,pr);
    if (radius>=60) {
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='500 '+(radius>80?12:10.5)+'px '+font;
      ctx.fillStyle='#ffcd9e';ctx.fillText('lens star',sx,sy+sr+12);
      ctx.fillStyle='#fff0da';ctx.fillText('planet',px+radius*.04,py-pr-10);
    }
    ctx.restore();
    ring(ctx,ix,iy,radius,'#aaceed99',1.1);
    ctx.restore();
  }

  // Each simulated exposure samples the magnification at the same instant
  // as the curve. Apply the same contrast stretch to every image.
  function stamp(index,flux) {
    const tile=document.createElement('canvas');
    tile.width=tile.height=64;
    const g=tile.getContext('2d'), image=g.createImageData(64,64);
    const signal=clamp((flux-1.2)/2.04);
    let seed=3403+index;
    const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
    for (let i=0;i<4096;i++) {
      const x=(i%64-31.5)/32,y=(Math.floor(i/64)-31.5)/32;
      const d=x*x+y*y;
      const spot=.74*Math.exp(-d*6.5)+.26*Math.exp(-d*2.3);
      const f=Math.max(0,(.70+2.68*signal**3.5)*spot+noise()*.1+noise()*.15*Math.sqrt(spot));
      image.data[i*4]=6+320*f;
      image.data[i*4+1]=4+90*f**1.52;
      image.data[i*4+2]=11+96*Math.max(0,f-1.25)**2;
      image.data[i*4+3]=255;
    }
    g.putImageData(image,0,0);
    return tile;
  }

  const tiles=[], values=[];
  const resolution=1680; // multiples of 14 keep the exposures on the curve
  function observed(i) {
    return values[i] ??= magnification(i/resolution);
  }

  // Use one set of transforms for the axes, observations and current marker.
  // The live charts measure seconds relative to now. The single lens event
  // has a fixed time axis even when playback slows near the planetary spike.
  function axes(g,w,h,font,kind,min,max,duration) {
    const lens=kind==='lens', rv=kind==='rv';
    const compact=h<135, small=compact || w<450;
    const left=rv ? (small?46:53) : lens?40:27;
    const right=w-(lens?Math.max(16,Math.min(23,w/29)):20);
    const side=lens ? Math.max(1,Math.min((right-left)/14-2,h*.2,44)) : 0;
    const top=lens?side+(compact?17:24):(compact?6:11);
    const bottom=h-(compact?32:41);
    const x=t=>left+(right-left)*(lens?t/duration:1+t/duration);
    const y=f=>bottom-(bottom-top)*(f-min)/(max-min);
    const axis='#a7c1dd99', tickFont=(small?10.5:12)+'px '+font;
    g.save();
    g.textBaseline='middle';
    g.font=tickFont;
    g.fillStyle='#aec2da';
    g.textAlign='right';
    const yTicks=lens?[1,2,3]:rv?[-20,0,20]:[.4,.6,.8,1];
    for (const value of yTicks) {
      const pos=y(value);
      if (pos<bottom-1) line(g,left,pos,right,pos,value===0?'#b1cae535':'#b1cae516');
      line(g,left-4,pos,left,pos,axis);
      if (lens || rv) g.fillText(String(value).replace('-','−'),left-8,pos);
    }
    line(g,left,top,left,bottom,axis);
    line(g,left,bottom,right,bottom,axis);
    g.textAlign='center';
    const interval=lens ? (w<380 ? 10 : 5) : (rv ? 10 : 5);
    const first=lens ? 0 : -Math.floor(duration/interval)*interval;
    for (let t=first;t<=(lens?duration:0);t+=interval) {
      const pos=x(t);
      line(g,pos,bottom,pos,bottom+4,axis);
      const label=!lens && t===0 ? 'now' : String(t).replace('-','−');
      g.fillText(label,pos,bottom+(compact?11:13));
    }
    g.fillStyle='#d4dfed';
    g.font='500 '+(compact?10.5:small?12:13)+'px '+font;
    g.fillText(lens?'time (days)':'time (s)',(left+right)/2,h-(compact?6:9));
    g.translate(small?9:10,(top+bottom)/2);
    g.rotate(-Math.PI/2);
    g.fillText(lens?'magnification':rv?(compact?'m/s':'velocity (m/s)'):'flux',0,0);
    g.restore();
    return {left,right,top,bottom,x,y,side};
  }

  function historyCurve(g,w,h,font,kind,range,samples,time) {
    const {color,min,max,sample,duration}=range;
    g.clearRect(0,0,w,h);
    const {right,top,bottom,x,y}=axes(g,w,h,font,kind,min,max,duration);
    line(g,right,top,right,bottom,'#c1d4ed55');
    g.beginPath();
    g.strokeStyle=color; g.lineWidth=1.9; g.lineJoin='round';
    for (const point of samples) g.lineTo(x(point.t-time),y(point.y));
    g.stroke();
    ring(g,right,y(sample),3.6,'#f7fbff',0,true);
  }

  function lightCurve(g,w,h,font,phase,flux) {
    g.clearRect(0,0,w,h);
    const {x:day,y,top,bottom,side}=axes(g,w,h,font,'lens',1,3.42,30);
    const x=t=>day(30*t);
    g.save();
    for (let i=0;i<=14 && i/14<=phase;i++) {
      const tile=tiles[i] ??= stamp(i,observed(i*resolution/14));
      const left=x(i/14)-side/2;
      g.drawImage(tile,left,1,side,side);
      g.strokeStyle='#7098c55c'; g.lineWidth=1;
      g.strokeRect(left,1,side,side);
    }
    const now=x(phase), point=y(flux);
    line(g,now,top-2,now,bottom,'#c8dff059');
    g.beginPath();
    for (let i=0;i<=phase*resolution;i++) g.lineTo(x(i/resolution),y(observed(i)));
    g.lineTo(now,point);
    g.lineWidth=w>480?2.8:2.2; g.lineJoin='round'; g.strokeStyle='#a1d9ff';
    g.stroke();
    ring(g,now,point,3.6,'#f4faff',0,true);
    g.textAlign='center'; g.textBaseline='middle';
    g.font=(h<135?10:12)+'px '+font; g.fillStyle='#d9e4f2';
    g.fillText('now',now,(side+top)/2);
    if (bottom-top>76 && w>=285) {
      g.font='500 '+(w>480?13:11)+'px '+font;
      g.fillStyle='#cbdcee';
      if (phase>=.48) g.fillText('stellar lens',x(.25),top+.32*(bottom-top));
      if (phase>=.75) {
        g.textAlign='left';
        g.fillText('planet',x(planetPhase)+10,y(observed(9*resolution/14)));
      }
    }
    g.restore();
  }

  function lens(ctx,env) {
    const phase=observationTime(env.elapsed), flux=magnification(phase);
    lensScene(ctx,env,phase,flux);
    lightCurve(env.line,env.plotW,env.plotH,env.font,phase,flux);
    return phase>=1;
  }

  // Exaggerated Doppler shifts. Narrow absorption lines move together;
  // the short ticks above the strip stay at their rest wavelengths.
  function spectrum(ctx, x, y, w, velocity, scaledVelocity, font, compact) {
    ctx.save();
    const width = Math.min(w, 296), left = x - width / 2, height = compact ? 10 : 13;
    const g = ctx.createLinearGradient(left, y, left + width, y);
    ['#5c64bc','#5caff5','#7bdbc2','#f1dc84','#f69565','#d94e55']
      .forEach((c, i) => g.addColorStop(i / 5, c));
    ctx.fillStyle = g;
    ctx.fillRect(left, y, width, height);
    const shift = scaledVelocity * width * .068;
    for (const [u, widthPx] of [[.10,1],[.20,2.5],[.23,1],[.36,1.6],[.49,3],[.66,1.5],[.72,2.6],[.89,2]]) {
      const restX = left + u * width;
      line(ctx, restX, y - 5, restX, y - 2, '#d0dfecb5', 1);
      line(ctx, restX + shift, y, restX + shift, y+height, '#040919dc', widthPx);
    }
    const neutral = Math.abs(velocity) < .05;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '500 ' + (compact ? 11 : 12) + 'px ' + font;
    ctx.fillStyle = neutral ? TEXT : velocity > 0 ? RED : BLUE;
    const note = velocity > 0 ? 'redshift · receding' : 'blueshift · approaching';
    ctx.fillText(neutral ? 'at rest wavelength' : note, x, y + height + 6);
    ctx.restore();
  }

  // Project the full circular orbits around the star's current position.
  // Seen edge-on, the three guides coincide along one diameter.
  function orbits(ctx,cx,cy,bodies,tilt,scale=1) {
    const projection=Math.cos(tilt);
    const radius=bodies.at(-1).orbit*scale;
    if (projection<.001) {
      line(ctx,cx-radius,cy,cx+radius,cy,'#b5cbe745');
      return;
    }
    const orbit=ctx.createLinearGradient(0,cy-radius*projection,0,cy+radius*projection);
    orbit.addColorStop(0,'#b6d6ff25'); orbit.addColorStop(1,'#b6d6ff47');
    ctx.strokeStyle=orbit;
    ctx.lineWidth=.9;
    for (const b of bodies.slice(1)) {
      const r=b.orbit*scale;
      ctx.beginPath(); ctx.ellipse(cx,cy,r,r*projection,0,0,TAU); ctx.stroke();
    }
  }

  function rv(ctx, env) {
    const {w,h,time,bodies,draw,positions,plot,font,tilt:inclination} = env;
    const compress = Math.cos(inclination);
    const side = h < 185 && w >= 475;
    const sw = side ? w * .56 : w, sh = side ? h : h - 46;
    const x = sw/2, y = sh/2;
    // Leave room for the entire outer guide even at maximum stellar offset.
    const reflex = .158;
    const R = Math.max(1, Math.min(sw*.39, (sh/2-1)/(1+reflex)));
    const outer = bodies[bodies.length - 1], scale = R / outer.orbit;
    // Illustrative edge-on semi-amplitudes (m/s). The stellar reflex
    // displacement contributed by each circular orbit is proportional
    // to K * period. +z is toward the viewer, +RV is receding.
    const K = bodies.map(b => b.rv);
    const amplitude = K.reduce((a,b) => a+b, 0);
    const radii = bodies.map((b,i) => i ? K[i] * b.period : 0);
    const stretch = reflex * R / radii.reduce((a,b) => a+b, 0);
    const posed = positions(time, inclination);
    let cx = x, cy = y, v = 0;
    for (let i=1; i<posed.length; ++i) {
      const cosPhase = posed[i].x / posed[i].b.orbit;
      cx -= stretch * radii[i] * cosPhase;
      cy -= stretch * radii[i] * posed[i].y / posed[i].b.orbit;
      v += K[i] * cosPhase * Math.sin(inclination);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, sw, sh);
    ctx.clip();
    orbits(ctx,cx,cy,bodies,inclination,scale);
    // The periods divide the outer planet's period, so one outer revolution
    // traces the star's whole reflex orbit about the barycenter.
    ctx.beginPath();
    for (let i=0; i<128; i++) {
      const t = outer.period*i/128;
      let px=x, py=y;
      for (let j=1; j<bodies.length; j++) {
        const b = bodies[j], phase = b.phase + TAU * t / b.period;
        px -= stretch * radii[j] * Math.cos(phase);
        py -= stretch * radii[j] * Math.sin(phase) * compress;
      }
      ctx.lineTo(px,py);
    }
    ctx.closePath();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#ffcb8288';
    ctx.stroke();
    line(ctx, x-3, y, x+3, y, '#ffe4aff0');
    line(ctx, x, y-3, x, y+3, '#ffe4aff0');
    for (const p of [...posed].sort((a, b) => a.z - b.z)) {
      const r = Math.max(3, p.b.size * R);
      draw(p, cx + p.x*scale, cy + p.y*scale, r);
    }
    ctx.restore();
    spectrum(ctx, side ? (w + sw) / 2 : w/2, side ? h/2 - 14 : h - 37,
      side ? w - sw - 26 : w - 40, v, v / amplitude, font, h < 215 || w < 430);
    plot({
      title:'radial velocity', color: v === 0 ? TEXT : v > 0 ? RED : BLUE,
      min:-amplitude, max:amplitude, sample:v, duration:outer.period
    });
  }

  window.EventScenes = {lens, rv, orbits, historyCurve};
})();
