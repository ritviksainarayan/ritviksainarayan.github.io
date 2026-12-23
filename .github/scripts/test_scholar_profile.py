import unittest

from scholar_profile import parse_profile


KEY = "sLscPDIAAAAJ:Tyk-4Ss8FVUC"
CLUSTER = "12841144354699666887"


def cell(count="3", cluster=CLUSTER):
    href = f"https://scholar.google.com/scholar?oi=bibs&amp;hl=en&amp;cites={cluster}" if cluster else ""
    return f'<td class="gsc_a_c"><a href="{href}" class="gsc_a_ac gs_ibl">{count}</a></td>'


def row(citation_cell, key=KEY):
    return f"""<tr class="gsc_a_tr">
      <td class="gsc_a_t">
        <a class="gsc_a_at" href="/citations?view_op=view_citation&amp;hl=en&amp;user=sLscPDIAAAAJ&amp;citation_for_view={key}">
           The Tale of a Hungry Subgiant and Its Brown Dwarf
        </a>
      </td>
      {citation_cell}
      <td class="gsc_a_y"><span>2026</span></td>
      </tr>"""


class ScholarTest(unittest.TestCase):
    def test_profile(self):
        other = "sLscPDIAAAAJ:Y0pCki6q_DkC"
        page = '<table><tbody id="gsc_a_b">' + row(cell()) + row(cell("", None), other) + '</tbody></table>'
        self.assertEqual(parse_profile(page), {KEY: (3, CLUSTER), other: (0, None)})

    def test_cluster_preserves_digits_and_thousands(self):
        for value in ("1,234", "1234*", " 1,234 <sup>*</sup> ", "1,234<span>*</span>"):
            self.assertEqual(parse_profile(row(cell(value))), {KEY: (1234, CLUSTER)})

    def test_explicit_uncited(self):
        for blank in ('<td class="gsc_a_c">&nbsp;</td>', cell("", None), cell("0", None)):
            self.assertEqual(parse_profile(row(blank)), {KEY: (0, None)})

    def test_challenge_missing_and_truncated_rows(self):
        for page in ('<form id="captcha-form">Sorry</form>', '<html>Access denied</html>',
                     row(cell()).split("</tr>")[0], row(cell()).replace("gsc_a_tr", "other")):
            self.assertEqual(parse_profile(page), {})

    def test_missing_or_ambiguous_is_unknown(self):
        for broken in ("", cell("", CLUSTER), cell("-1"), cell("1,2"), cell("1.5"),
                       cell("–"), cell("*"), cell("5", "123,789"), cell("4", "bad"),
                       cell("4", "4&amp;cites=5"), cell()+cell("", None),
                       '<td class="gsc_a_c"><a href="/oops"></a></td>',
                       '<td class="gsc_a_c"><a class="gsc_a_ac"></a></td>',
                       '<td class="gsc_a_c"><a class="gsc_a_ac" href=""></td>',
                       '<td class="gsc_a_c"><img src="loading.gif"></td>',
                       '<td class="gsc_a_c">'):
            with self.subTest(broken=broken):
                self.assertEqual(parse_profile(row(broken)), {KEY: (None, None)})

    def test_duplicates(self):
        self.assertEqual(parse_profile(row(cell()) * 2), {KEY: (3, CLUSTER)})
        self.assertEqual(parse_profile(row(cell()) + row(cell("", None))), {KEY: (None, None)})


if __name__ == "__main__":
    unittest.main()
