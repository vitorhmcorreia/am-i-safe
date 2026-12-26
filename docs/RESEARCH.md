# What already exists

Looked at on 2026-12-26, before design started. The three closest tools, one for each form this project takes:

| | [URLCheck](https://github.com/TrianguloY/URLCheck) | [Mitaka](https://github.com/ninoseki/mitaka) | [CheckShortURL](https://checkshorturl.com) |
|---|---|---|---|
| Form | Android app, open source | Extension for Chrome and Firefox, open source | Website |
| Idea | Stands between a tapped link and the browser | Right-click text to look it up in about 50 services | Reveals where a short link leads, then points to scanners |
| Studied | Source code and listing | Source code and listing | The page (its result screen couldn't be read) |

**URLCheck.** *Taken:* being the default browser as a way to catch every link, accepting shared and selected text, and
handing the link on to a named browser. *Done differently:* it is a toolbox of modules to configure, which suits experts. Its
lookalike check says a link contains non-ASCII characters, but not which letter, or what it imitates. VirusTotal needs the person's own
API key.

**Mitaka.** *Taken:* scanners as a plain list of address builders, no servers in between, and understanding "defanged" links
such as `hxxps://evil[.]com`. *Done differently:* it is made for security analysts. Its VirusTotal address is made from a hash of the
link, which finds nothing for a link nobody has checked yet; ours makes VirusTotal analyse it.

**CheckShortURL.** *Taken:* the central idea that a site can hand over to several scanners and leave the judgement to the
visitor. *Done differently:* it handles short links and doesn't mention lookalike addresses.

Vendors' own checkers (ESET, NordVPN, Bitdefender, F-Secure) were looked at too. Each gives one company's verdict, and
none could be shown to accept a link through its address (some ignored it, some blocked the test), so they aren't used as scanners here.

**The gap.** Nothing found explains a lookalike address in words a non-technical person understands *and* hands over to
independent scanners. Testing showed why both halves are needed: see [SCANNERS.md](SCANNERS.md).
