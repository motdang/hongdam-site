{"title": "Thai takes 0.96 to 1.52 times English tokens, not 2.6; Qwen 3.8 still bills 38% more", "title_th": "ภาษาไทยใช้โทเคน 0.96 ถึง 1.52 เท่าของภาษาอังกฤษ ไม่ใช่ 2.6 เท่า แต่ Qwen 3.8 ยังคิดเงินเพิ่ม 38%", "date": "2026-12-11", "beat": "models",
 "dek": "A paper from 8 December puts Thai at 2.6 times the tokens of English. On four Workers AI models we measured 0.96 to 1.52. The bill for a Thai question moved from 12% less to 38% more, set by each model's hidden thinking.",
 "dek_th": "งานวิจัยวันที่ 8 ธันวาคมบอกว่าภาษาไทยใช้โทเคนมากกว่าภาษาอังกฤษ 2.6 เท่า เราวัดบนสี่โมเดลใน Workers AI ได้ 0.96 ถึง 1.52 เท่า ส่วนค่าใช้จ่ายต่อคำถามภาษาไทยมีตั้งแต่ถูกกว่า 12% ไปจนถึงแพงกว่า 38% ขึ้นกับว่าโมเดลแต่ละตัวคิดในใจยาวแค่ไหน",
 "cards": ["ai-assistant", "ai-line", "ai-own"],
 "sources": [
  {"t": "[2612.13913] High-Fertility Languages Reason in Compressed, … Chains", "u": "https://arxiv.org/abs/2612.13913"},
  {"t": "Pricing · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/platform/pricing/"},
  {"t": "qwen3.8-27b (Qwen) · Cloudflare AI docs · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/"},
  {"t": "gemma-4-26b-a4b-it (Google) · Cloudflare AI docs · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/"},
  {"t": "deepseek-v4.1-flash-1017 (DeepSeek) · Cloudflare AI docs · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/"}
 ],
 "card": {"big": "Thai costs 0.96–1.52× English", "sub": "Not 2.6×. The thinking sets the bill"}}
---
A model reads and writes in tokens, the word pieces it is billed by. Its tokenizer, the part that cuts text into tokens, can cut the same sentence into more pieces in Thai than in English. The ratio is called fertility. A paper posted on 8 December 2026 puts Thai at 2.6 times English, and finds that models reasoning in Thai write far less than 2.6 times as much [1]. We measured four models on Cloudflare Workers AI this morning with 20 word problems in English and Thai. The Thai question took 0.96 to 1.52 times the tokens. What a Thai question costs in the end depends less on the tokenizer than on how long each model thinks.

## The question: 0.96 to 1.52 times English

Each problem went to each model 3 times in each language, with "think step by step, then end with a line 'Answer: '" in the same language as the question. We subtracted the tokens of the instruction alone, so the counts below are the problem text only, summed over 20 problems:

| Model | English | Thai | Thai ÷ English | Range, one problem |
| --- | --- | --- | --- | --- |
| Qwen 3.8 27B | 716 | 689 | 0.96 | 0.64 to 1.17 |
| Gemma 4 26B | 697 | 809 | 1.16 | 0.87 to 1.45 |
| DeepSeek V4.1 Flash | 646 | 902 | 1.40 | 1.03 to 1.94 |
| Llama 3.1 8B | 647 | 981 | 1.52 | 0.97 to 2.12 |

Llama 3.1 8B has the oldest tokenizer of the four and the most expensive one for Thai. Qwen 3.8 cuts Thai about as tightly as English. A figure of 2.6 describes the paper's model set, not these four.

## The bill follows the answer, not the question

Questions are short; answers are long. Output tokens cost 3 to 7 times input tokens on these models [2], so the answer sets the bill:

| Model | Output, English | Output, Thai | Thai longer, problems | Right, English | Right, Thai |
| --- | --- | --- | --- | --- | --- |
| Qwen 3.8 27B | 273 | 382 | 19 of 20 | 59 of 60 | 60 of 60 |
| Gemma 4 26B | 1,217 | 1,063 | 8 of 20 | 60 of 60 | 60 of 60 |
| DeepSeek V4.1 Flash | 152 | 162 | 13 of 20 | 60 of 60 | 60 of 60 |
| Llama 3.1 8B | 302 | 532 | 15 of 20 | 51 of 60 | 47 of 60 |

Output is the mean tokens per answer over 60 answers. At the listed prices, read 11 December 2026 [2], 1,000 questions like these cost:

```chart
{"title": "Thai question cost, English = 100", "unit": "", "lower_is_better": true,
 "rows": [["Gemma 4 26B", 88], ["DeepSeek V4.1 Flash", 109], ["Qwen 3.8 27B", 138]],
 "note": "Input and output tokens at Workers AI list prices, 60 answers per language. English per 1,000 questions: Gemma $0.37, DeepSeek $0.20, Qwen $0.92. Measured 11 December 2026."}
```

Llama 3.1 8B is left out: the `-fast` id we called is not on the pricing page under its own name, so its price is unknown. It also got 4 fewer Thai problems right; 4 of its Thai answers ran past the 4,000-token limit without reaching an answer line.

Gemma's 12% saving and DeepSeek's 9% rise change direction from problem to problem: Thai ran longer on 8 and 13 of 20. Qwen's Thai answers ran longer on 19 of 20.

## Qwen 3.8 thinks in English, and longer when asked in Thai

Qwen 3.8 and Gemma 4 reason before they answer, out of sight; Workers AI lists reasoning for both, on at its highest level by default for Qwen [3][4]. The thinking is billed as output. We sent the 20 problems once more to those two models, in each language, and read the thinking the API returns beside the answer:

| Model, language | Thinking, characters | Letters in Thai script | Answer, characters |
| --- | --- | --- | --- |
| Qwen 3.8, English | 491 | 0% | 224 |
| Qwen 3.8, Thai | 906 | 18% | 280 |
| Gemma 4, English | 2,236 | 0% | 800 |
| Gemma 4, Thai | 1,940 | 26% | 574 |

Both models think mostly in English when the question is Thai. Qwen's thinking copied the Thai question back word for word on 11 of 20 problems, Gemma's on 3. Qwen's thinking grew 85% for a Thai question; its visible answer grew 25%. Gemma thought 13% less and answered 28% shorter.

DeepSeek V4.1 Flash returned no thinking for any question, although its page lists reasoning at "high" by default [5]. Whether it reasons without billing it is unknown.

## The paper's slope, on our numbers

The paper fits reasoning length against fertility and gets slopes of 0.10 to 0.29 across four models that reason in the question's language: a language at 2 times English fertility gets 1.10 to 1.29 times the reasoning [1]. It excludes DeepSeek R1, DeepSeek V3.2 and Gemma 3, which it found reasoning in English whatever the question's language [1]. On our run, DeepSeek V4.1 Flash, which wrote its Thai steps in Thai, lands inside that range at 0.17 (output ratio 1.07 on fertility 1.40). Llama 3.1 8B lands far outside it at 1.47: its Thai answers grew faster than its Thai input.

## Measure it on your own text

Twenty arithmetic problems, translated by us, are not a customer's chat log. Run the same check on 20 of your own Thai messages and their English versions, with the endpoint on each model's page [3]; the reply carries the counts in `usage`:

```python
import os, requests
URL = "https://api.cloudflare.com/client/v4/accounts/%s/ai/run/" % os.environ["CF_ACCOUNT"]
H = {"Authorization": "Bearer " + os.environ["CF_TOKEN"]}

def tokens(model, text):
    r = requests.post(URL + model, headers=H, json={"max_tokens": 4000,
                      "messages": [{"role": "user", "content": text}]}).json()
    u = r.get("result", r)["usage"]
    return u["prompt_tokens"], u["completion_tokens"]

pairs = [("How much change from 500 baht for 7 mangoes at 35 each?",
          "มะม่วงลูกละ 35 บาท ซื้อ 7 ลูก จ่าย 500 บาท ได้เงินทอนกี่บาท")]
for en, th in pairs:
    print(tokens("@cf/qwen/qwen3.8-27b", en), tokens("@cf/qwen/qwen3.8-27b", th))
```

Read the second number of each pair. On a model that thinks, that is where Thai costs more or less, and the price page's input column says little about it.

Method: measured 11 December 2026, 06:41 to 07:11 Bangkok. 480 answers in the main run (4 models, 2 languages, 20 problems, 3 times each), at each model's default settings. 47 calls failed, most on the per-minute rate limit, and were sent again until answered. The second run, 80 answers, read the returned thinking text. Right answers computed in Python; the Thai translation is ours.
