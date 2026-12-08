# Exam Question Draw – losování zkušebních otázek

Webová aplikace pro náhodné losování otázek ke státním závěrečným zkouškám studijního programu SIPZ a ke zkouškám z předmětů zaměřených na legislativu a regulaci zdravotnických prostředků (FBMI ČVUT v Praze). Studenti ji mohou využít také k přípravě na zkoušku.

Aplikace běží celá v prohlížeči (HTML, CSS, JavaScript), nepotřebuje server ani přihlášení. Historie losování se ukládá pouze v daném prohlížeči a lze ji exportovat do CSV.

## Úprava otázek

Otázky jsou uloženy v CSV souborech ve složce [`data/`](data/). Při změně otázek:

1. Upravte soubor v Excelu a uložte jej jako **CSV UTF-8 (oddělený středníkem)** se stejným názvem souboru a stejnými záhlavími sloupců.
2. Na GitHubu otevřete složku `data/`, zvolte **Add file → Upload files**, nahrajte soubor a potvrďte **Commit changes**.
3. Změna se na webu projeví zhruba do několika minut. Předchozí verze souborů zůstávají dostupné v historii repozitáře.

Seznam zkoušek je v souboru `data/subjects.csv`:

```csv
id;label;type;main_file;supplementary_file;jazyk
SZZ_SIPZ;SZZ – SIPZ;szz;SZZ_SIPZ.csv;;cs
F7PMSLKH;F7PMSLKH;subject;F7PMSLKH_main.csv;F7PMSLKH_supplementary.csv;cs
```

- `type`: `szz` (losování z okruhů `okruh1`–`okruh3`) nebo `subject` (hlavní a doplňující otázka).
- `supplementary_file`: ponechte prázdné, pokud předmět nemá doplňující otázky.
- `jazyk`: `cs` nebo `en` – jazyk rozhraní, který se nastaví po výběru zkoušky.

Nový předmět se přidá novým řádkem v `subjects.csv` a příslušnými CSV soubory, bez úprav kódu.

Formát souborů s otázkami:

| Soubor | Sloupce |
|---|---|
| SZZ | `okruh;cislo;text_otazky` |
| Hlavní otázky předmětu | `okruh;cislo;nazev;popis;text_otazky` (`okruh` = `main`) |
| Doplňující otázky | `cislo;nazev;popis;zdroj_hlavni;text_otazky` |

`cislo` musí být v rámci souboru jedinečné. `zdroj_hlavni` je číslo hlavní otázky, k jejímuž tématu doplňující otázka patří; doplňující otázka ke stejnému tématu jako vylosovaná hlavní otázka se nelosuje. Pokud se některý soubor nepodaří načíst, aplikace zobrazí upozornění a ostatní zkoušky zůstanou dostupné.

## Spuštění na vlastním počítači

Otevřete složku ve VS Code a spusťte `index.html` přes rozšíření **Live Server**. Dvojklik na `index.html` nestačí, protože prohlížeč pak nenačte CSV soubory.

## Autoři a citace

V. Kamenský, O. Gajdoš, M. Holá. FBMI ČVUT v Praze, 2026.

Doporučená citace:

> Exam Question Draw. V. Kamenský, O. Gajdoš, M. Holá. FBMI ČVUT v Praze, 2026.

## Využití umělé inteligence

Aplikace byla vyvíjena s podporou nástrojů generativní umělé inteligence ChatGPT (OpenAI) a Claude (Anthropic). Tyto nástroje byly využity při implementaci programového kódu, animací a zvukových efektů.

Koncepce aplikace, pravidla losování, výběr a znění zkušebních otázek i podoba jednotlivých funkcí vznikly pod vedením autorů, kteří výstupy vytvořené s podporou AI průběžně revidovali a testovali.

## Licence

Aplikace je poskytována pod licencí [Creative Commons Uveďte původ–Neužívejte komerčně 4.0 Mezinárodní (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/deed.cs). Plné znění je v souboru [LICENSE](LICENSE).

Zkušební otázky ve složce `data/` jsou součástí studijních podkladů FBMI ČVUT a licence aplikace se na ně nevztahuje.
