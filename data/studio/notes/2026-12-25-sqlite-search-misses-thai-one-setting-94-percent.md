{"title": "SQLite search returned nothing for 834 of 1,190 Thai questions; one setting puts 94% first", "title_th": "ค้นภาษาไทยด้วย SQLite ค่าเริ่มต้น ไม่เจอเลย 834 จาก 1,190 คำถาม เปลี่ยนค่าเดียว เจอหน้าที่ถูกเป็นอันดับแรก 94%",
 "date": "2026-12-25", "beat": "models",
 "dek": "SQLite's default search cuts Thai at its vowel and tone marks, so น้ำ (water) found 2 of 46 pages. Its built-in trigram setting beat a 118M-parameter AI search model on the same Thai test.",
 "dek_th": "ระบบค้นหาค่าเริ่มต้นของ SQLite ตัดข้อความไทยตรงสระบน สระล่าง และวรรณยุกต์ ค้นคำว่า น้ำ จึงเจอแค่ 2 จาก 46 หน้า ส่วนโหมด trigram ที่มีมาในตัวทำคะแนนได้ดีกว่าโมเดล AI ขนาด 118 ล้านพารามิเตอร์ในชุดทดสอบเดียวกัน",
 "cards": ["web-search", "vibe", "ai-assistant"],
 "sources": [
  {"t": "SQLite FTS5 Extension", "u": "https://www.sqlite.org/fts5.html"},
  {"t": "SQL statements · Cloudflare D1 docs", "u": "https://developers.cloudflare.com/d1/sql-api/sql-statements/"},
  {"t": "google-deepmind/xquad", "u": "https://github.com/google-deepmind/xquad"},
  {"t": "intfloat/multilingual-e5-small · Hugging Face", "u": "https://huggingface.co/intfloat/multilingual-e5-small"},
  {"t": "PostgreSQL: Documentation: pg_trgm", "u": "https://www.postgresql.org/docs/current/pgtrgm.html"},
  {"t": "PGroonga: Multilingual Full Text Search | Supabase Docs", "u": "https://supabase.com/docs/guides/database/extensions/pgroonga"}
 ],
 "card": {"big": "น้ำ: 2 pages found of 46", "sub": "SQLite search in Thai, and the setting that fixes it"}}
---
SQLite is the small database inside phone apps, desktop apps and Cloudflare's D1. Its search engine, FTS5, comes with it, and D1 includes it too [1][2]. An app built and tested in English gets a search box that works. We put the same 240 pages in English and in Thai through it on 25 December 2026. In Thai, 70% of questions returned an empty list, with no error.

## The default setting cuts Thai words at their vowel marks

A search engine first splits text into tokens, the pieces it can look up. FTS5's default splitter, `unicode61`, counts letters and numbers as parts of a word and everything else as a gap [1]. Thai writes some vowels and all its tone marks above or below the letters, and Unicode files those as marks, not letters. Each one becomes a gap. Thai also puts no spaces between words, so whatever survives between two marks is glued together.

ร้านกาแฟเปิดกี่โมง ("what time does the coffee shop open") is stored as four pieces:

```text
ร | านกาแฟเป | ดก | โมง
```

ร้าน (shop), กาแฟ (coffee) and เปิด (open) are not among them. A customer typing any of the three does not find this line by that word.

SQLite's manual shows how to count marks as letters, with `categories 'L* N* Co Mn'` [1]. We tried the wider `M*`. The sentence then becomes one 18-character piece, findable only by typing all of it.

## Trigrams took Thai from 21% to 94%

FTS5 has another splitter, `trigram`, which indexes every run of three characters and ignores word boundaries [1]. We compared them on XQuAD, a public set of 240 Wikipedia paragraphs and 1,190 questions, professionally translated so that the Thai and English match one to one [3]. A search scores when the paragraph with the answer comes first. Each question's pieces were joined with OR and ranked by FTS5's own ranking.

```chart
{"title": "Thai questions with the right paragraph first", "unit": "%", "lower_is_better": false,
 "rows": [["SQLite default (unicode61)", 20.9], ["SQLite, marks counted as letters", 21.2], ["multilingual-e5-small, an AI model", 88.8], ["SQLite trigram", 93.9], ["SQLite, words split by PyThaiNLP first", 94.0]],
 "note": "1,190 questions, 240 paragraphs, SQLite 3.53.4, measured 25 December 2026."}
```

| Method | Thai: right one first | Thai: empty list | English: right one first |
| --- | --- | --- | --- |
| SQLite default | 249 (20.9%) | 834 | 1,094 (91.9%) |
| SQLite, marks as letters | 252 (21.2%) | 838 | 1,094 (91.9%) |
| SQLite trigram | 1,117 (93.9%) | 0 | 1,076 (90.4%) |
| SQLite, split by PyThaiNLP | 1,119 (94.0%) | 0 | 1,094 (91.9%) |
| multilingual-e5-small | 1,057 (88.8%) | 0 | 1,121 (94.2%) |

The AI model turns each text into an embedding, a list of numbers placed so that similar meanings sit close together [4]. It is a small one, at 118M parameters, and a larger one may score higher. XQuAD's questions also reuse many words from their paragraph, which favours matching by letters. Where customers ask for "somewhere to sleep" and the page says "guesthouse", letters do not help and an embedding can.

PyThaiNLP, a free Python library that finds Thai word boundaries, ties with trigram. It needs a step before saving and before searching; trigram needs neither.

## One-word searches fail more often than questions

Most people type a word. We took each of the 5,357 distinct Thai words of two characters or more in those paragraphs and searched for it alone.

| Setting | Words that found at least one of their pages | Results without the word in them |
| --- | --- | --- |
| Default | 1,528 (28.5%) | 12,032 |
| Marks as letters | 697 (13.0%) | 0 |
| Trigram | 5,074 (94.7%) | 0 |

น้ำ (water) is in 46 paragraphs and the default found 2. เมือง (city) is in 48 and it found none. The default also returned pages without the word, because the pieces left after cutting match other words' pieces.

The 283 words trigram missed are the two-character ones, such as ยา (medicine). The manual says a search under three characters matches nothing, and that `LIKE` on the same table falls back to reading every row [1]. `LIKE` found all 283.

## The change is one line, plus a branch for short words

The splitter is chosen when the table is created, so the search table is built again from your main table:

```sql
DROP TABLE IF EXISTS pages_fts;  -- the search table, not your pages
CREATE VIRTUAL TABLE pages_fts USING fts5(body, tokenize = 'trigram');
INSERT INTO pages_fts(rowid, body) SELECT id, body FROM pages;
```

If triggers copy new pages into the search table, they work again once a table of the same name and columns exists. For a whole question, build the query from its three-character pieces:

```js
function thaiQuery(text) {
  const c = [...text.replace(/[?!"]/g, " ").trim()];
  const parts = new Set();
  for (let i = 0; i + 3 <= c.length; i++) parts.add(c.slice(i, i + 3).join(""));
  return [...parts].map((p) => `"${p}"`).join(" OR ");
}
// SELECT rowid FROM pages_fts WHERE pages_fts MATCH ? ORDER BY rank LIMIT 5
```

This function, run in Node 24, gave the 1,117 in the table above. For one word of three characters or more, put it in double quotes and `MATCH` it whole. For two characters, use `body LIKE '%ยา%'`.

The index grows: 657 KB against 228 KB for 500 KB of Thai text. The median question took 1.1 ms on a laptop. Trigram also matches inside longer words, so a search for ตาก (a province) returns ตากแดด (to dry in the sun).

## Postgres has the same gap

We ran the test on PostgreSQL 19.0 in its PGlite build, which runs inside Node. Its text search with the `simple` setting put 245 of the 1,190 Thai questions right (20.6%) and returned nothing for 844. Sorting by `word_similarity` from the `pg_trgm` extension [5] put 1,010 right (84.9%). A Postgres server with another locale may split Thai differently, and `SELECT to_tsvector('simple', 'ร้านกาแฟเปิดกี่โมง')` shows how yours does. Supabase also offers PGroonga, an extension for languages Postgres's own search does not cover [6]; we did not test it.

## A two-minute check for your own app

- Search your app for น้ำ, or any common Thai word you can see on a page. An empty list, or far fewer results than you expect, is this fault.
- In the code, look for `fts5(` with no `tokenize`, or with `unicode61` or `porter`. `porter` wraps the same splitter [1].
- Lao, Khmer and Burmese also write vowels as marks and put few or no spaces between words. We measured Thai only.
