# Store listing

Ready to paste into the Chrome, Firefox and Edge stores. Screenshots of the extension itself (1280 × 800, in `docs/images/`):
`extension-lookalike.png`, `extension-borrowed-name.png`, `extension-popup.png`. `npm run build && npm run images` redraws them. Icon: `src/icons/icon-128.png`.

**Category:** Privacy & Security (if a store has no such category, the closest one) · **Languages:** English, Portuguese
(the package has `pt_PT` and `pt_BR`; if a store asks for each, the same Portuguese text serves both)

## English

**Name:** Am I Safe? Link checker

**Summary:** Right-click a link to see its real address, then ask VirusTotal and other scanners about it. You decide.

> Some links lie. аmazon.com can be spelled with a Cyrillic letter. amazon.com.evil.ru belongs to evil.ru. The text can say one site while the link opens another.
>
> Right-click any link and choose "Check this link". You see:
>
> • the real address, with odd letters highlighted
> • what stands out, in plain words: borrowed names, decoys, hidden destinations, shortened links
> • buttons for VirusTotal, Google Safe Browsing, Norton Safe Web, urlscan.io and others, with the link or just its site name already filled in
>
> It never tells you a site is "safe". It shows facts and where to ask. The decision is yours.
>
> Private by design: no account, no statistics, no adverts, and no access to the pages you visit. A link leaves your computer only when you press a scanner's button.
>
> Free and open source: github.com/vitorhmcorreia/am-i-safe. Not affiliated with the scanners or companies named.

## Português

**Nome:** Am I Safe? Verificador de links

**Resumo:** Clique num link com o botão direito, veja o endereço verdadeiro e consulte o VirusTotal e outros serviços. A decisão é sua.

> Há links que mentem. аmazon.com pode estar escrito com uma letra cirílica. amazon.com.evil.ru pertence a evil.ru. O texto pode indicar um site e o link abrir outro.
>
> Clique num link com o botão direito e escolha "Verificar este link". Vê logo:
>
> • o endereço verdadeiro, com as letras estranhas assinaladas
> • o que chama a atenção, em palavras simples: nomes emprestados, engodos, destinos escondidos, links encurtados
> • botões para o VirusTotal, Google Safe Browsing, Norton Safe Web, urlscan.io e outros, com o link ou só o nome do site já preenchido
>
> Nunca diz que um site é "seguro". Mostra factos e onde perguntar. A decisão é sua.
>
> Privado: sem conta, sem estatísticas, sem anúncios e sem acesso às páginas que visita. O link só sai do seu computador quando carrega no botão de um serviço.
>
> Gratuito e de código aberto: github.com/vitorhmcorreia/am-i-safe. Sem ligação aos serviços ou empresas referidos.

## Answers for the review forms

- **Single purpose:** checking a link the user chooses before opening it.
- **contextMenus:** adds two items to the right-click menu: "Check this link" on a link, and "Check the selected link" on selected text.
- **activeTab:** offers the current page's address when the user opens the extension's window. Nothing is read from the page.
- **Remote code:** none. **Host permissions:** none. **Data collected:** none.
- **Privacy policy:** https://github.com/vitorhmcorreia/am-i-safe/blob/main/PRIVACY.md
