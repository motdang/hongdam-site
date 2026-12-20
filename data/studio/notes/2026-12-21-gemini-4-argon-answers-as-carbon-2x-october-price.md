{"title": "Gemini 4 Argon now answers as Carbon, at twice its October price per token", "title_th": "Gemini 4 Argon ตอนนี้ตอบด้วย Carbon แทน ราคาต่อโทเคนเป็นสองเท่าของเดือนตุลาคม",
 "date": "2026-12-21", "beat": "models",
 "dek": "An app still calling gemini-4-argon has run on Gemini Carbon since 15 December. The price per token doubled on 1 December, and Google says Carbon thinks longer per turn, so the same call costs more and can stop short.",
 "dek_th": "แอปที่ยังเรียก gemini-4-argon อยู่ ถูกส่งไปรันบน Gemini Carbon ตั้งแต่ 15 ธันวาคม ราคาต่อโทเคนขึ้นเป็นสองเท่าตั้งแต่ 1 ธันวาคม และ Google ระบุว่า Carbon คิดนานกว่าเดิมในแต่ละรอบ คำขอเดิมจึงแพงขึ้น และคำตอบอาจถูกตัดกลางคันได้",
 "cards": ["ai-assistant", "ai-batch", "ai-own"],
 "sources": [
  {"t": "Gemini deprecations - Gemini API | Google AI Studio", "u": "https://ai.google.dev/gemini-api/docs/deprecations"},
  {"t": "Gemini Developer API pricing | Gemini API | Google AI for Developers (archived 2 November 2026)", "u": "https://web.archive.org/web/20261102112127/https://ai.google.dev/gemini-api/docs/pricing"},
  {"t": "What's new in Gemini Carbon - Gemini API | Google AI Studio", "u": "https://ai.google.dev/gemini-api/docs/whats-new-gemini-4-carbon"},
  {"t": "Gemini Developer API pricing - Gemini API | Google AI Studio", "u": "https://ai.google.dev/gemini-api/docs/pricing"},
  {"t": "Generating content - Gemini API | Google AI Studio", "u": "https://ai.google.dev/api/generate-content"},
  {"t": "Release notes - Gemini API | Google AI Studio", "u": "https://ai.google.dev/gemini-api/docs/changelog"}
 ],
 "card": {"big": "Argon now runs as Carbon", "sub": "2× October's price, longer thinking"}}
---
Since 15 December 2026, a request to `gemini-4-argon` from an existing project goes to `gemini-4-carbon` instead; new projects cannot call Argon at all [1]. Nothing in the request changes and no error comes back. Two things did change for the person paying: the price per token is twice what Argon cost in October, and Google's own migration guide says Carbon spends more thinking tokens per turn than Argon on complex tasks [2][3].

## The price per token doubled on 1 December, before the switch

Google launched Argon on 13 October 2026 [1]. Its pricing page, as archived on 2 November, already carried the rise: every paid price ran "through November 30, 2026", then doubled from 1 December [2].

| Paid tier, per 1M tokens, USD | Argon, to 30 November | Argon, from 1 December | Carbon, read 21 December |
| --- | --- | --- | --- |
| Input | $2.00 | $4.00 | $4.00 |
| Output, thinking included | $10.00 | $20.00 | $20.00 |
| Batch input | $1.00 | $2.00 | $2.00 |
| Batch output | $5.00 | $10.00 | $10.00 |

Argon from 1 December and Carbon are the same rates; Google says Standard, Batch, Flex and Priority rates match, and invoices now show Carbon's SKUs (the line items on the bill) [3][4]. So the reroute itself did not move the price per token. The jump came two weeks earlier, and a team that set its budget in October is paying twice that rate whichever name the invoice prints.

## The same call now thinks longer

A thinking model writes hidden reasoning before its answer, and that reasoning is billed as output [4]. The migration guide gives three steps for Argon users: account for longer thinking, leave `thinking_level` at `medium` (Carbon's default) or set `low`, and raise `max_output_tokens` to at least 32,768 with longer HTTP timeouts [3]. How much longer Carbon thinks is not on the page; it is unknown until you measure your own calls.

Two failures follow from the guide's own advice:

- **The bill per call rises again.** More thinking tokens at $20 per million is more output on every request, on top of the December rate.
- **Answers stop short.** `max_output_tokens` is one budget for thinking and answer together. A limit sized for Argon's thinking leaves less room for the answer once Carbon thinks longer. The reply then ends early, with a finish reason of `MAX_TOKENS` instead of `STOP` [5].

## What it costs, worked through

A calculation, not a measurement: 1,000 calls a day, each 2,000 tokens in and 3,000 tokens out, thinking included, at the list prices read on 2 November and 21 December 2026 [2][4]. The token counts are the same for every model, which Carbon's longer thinking breaks in Carbon's disfavour.

```chart
{"title": "1,000 calls a day, same tokens, USD", "unit": "", "lower_is_better": true,
 "rows": [["Argon, October", 34], ["Gemini Helium", 25.5], ["Gemini Neon", 51], ["Carbon (Argon from 1 Dec)", 68]],
 "note": "Calculated, not measured: 2,000 input and 3,000 output tokens per call at paid-tier list prices. Argon October price from the pricing page archived 2 November 2026; the rest read 21 December 2026. Real thinking lengths differ by model."}
```

Google points Argon users who want speed to Gemini Neon, at $3.00 in and $15.00 out per million, 25% under Carbon per token [3][4]. Gemini Helium, released on 18 December, lists $1.50 in and $7.50 out [4][6]. Neither is a drop-in match for Argon's reasoning, and their thinking lengths on your prompts are unknown until tested.

## Check which model answered

Every `generateContent` reply carries a `modelVersion` field, the model version that produced it [5]. Logging that field next to `usageMetadata` gives the two numbers this change moved: which model ran, and how many tokens it spent thinking.

```python
from google import genai
client = genai.Client()

r = client.models.generate_content(
    model="gemini-4-argon",
    contents="Plan a three-step migration for a 40-table Postgres schema.",
)
u = r.usage_metadata
print(r.model_version, r.candidates[0].finish_reason,
      u.prompt_token_count, u.thoughts_token_count, u.candidates_token_count)
```

Run it on 20 of your real prompts with `model="gemini-4-carbon"` and `thinking_level` at `low` and `medium`, and with Neon. Three numbers decide the move: thinking tokens per call, the share of replies ending in `MAX_TOKENS`, and the answers you would accept. The fix in code is one line, the model string; the guide adds the larger `max_output_tokens` and timeout [3].
