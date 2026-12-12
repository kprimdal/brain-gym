# English word data

`../../anagrams/data/english.ts` (anagrams, words of 3 to 8 letters) and `english.ts` here
(words of 3 to 5 letters) are generated from **SCOWL** (Spell Checker Oriented Word Lists)
by Kevin Atkinson, release 2020.12.07.

- Source: http://wordlist.aspell.net/ , downloaded once from
  https://downloads.sourceforge.net/project/wordlist/SCOWL/2020.12.07/scowl-2020.12.07.tar.gz
- Generator: `src/games/anagrams/tools/build-english.mjs` (instructions at the top of the file).
- Only lowercase a-z words are kept (no proper nouns, no apostrophes).

## Tiers

| tier | SCOWL lists | use |
|---|---|---|
| 1 | `english-words.10` | puzzle targets, lowest levels |
| 2 | `english-words.20` | puzzle targets |
| 3 | `english-words.35` | puzzle targets at the top level, ladder paths at levels 4-5 |
| 4 | `english-`, `american-`, `british-words` up to size 60, plus blocked words | accepted when typed, never shown |

The `english-words` lists are spelling-neutral, so targets never depend on US or UK spelling;
both spellings are accepted from tier 4. A short blocklist in the generator moves slurs and
crude words to tier 4, so they are accepted but never shown as a target, hint or par word.

## Licence

SCOWL is permissively licensed. Its copyright notice, which must travel with the data:

> Copyright 2000-2018 by Kevin Atkinson
>
> Permission to use, copy, modify, distribute and sell these word lists, the associated
> scripts, the output created from the scripts, and its documentation for any purpose is
> hereby granted without fee, provided that the above copyright notice appears in all copies
> and that both that copyright notice and this permission notice appear in supporting
> documentation. Kevin Atkinson makes no representations about the suitability of this array
> for any purpose. It is provided "as is" without express or implied warranty.

SCOWL also incorporates public-domain material (Moby Words II, Brian Kelk's UK English
Wordlist) and lists from Alan Beale's 12Dicts and ENABLE under similar terms; the full
`Copyright` file of the release lists them all.
