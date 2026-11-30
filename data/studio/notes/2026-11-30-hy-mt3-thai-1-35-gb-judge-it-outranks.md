{"title": "Hy-MT3 translates Thai from a 1.35 GB file; a model it outranks gives half its score", "title_th": "Hy-MT3 แปลภาษาไทยได้จากไฟล์ขนาด 1.35 GB แต่ครึ่งหนึ่งของคะแนนมาจากโมเดลที่มันเอาชนะเอง", "date": "2026-11-30", "beat": "models",
 "dek": "Tencent's new translation models cover 102 languages, Thai, Khmer and Burmese among them. DeepSeek V4.1 Flash co-grades the report and also loses in it. On our app strings, four Workers AI models changed none of 580 placeholders.",
 "dek_th": "โมเดลแปลภาษารุ่นใหม่ของ Tencent รองรับ 102 ภาษา รวมถึงไทย เขมร และพม่า ในรายงานของ Tencent โมเดลที่ช่วยให้คะแนนคือ DeepSeek V4.1 Flash ซึ่งเป็นหนึ่งในโมเดลที่ถูกจัดอันดับให้แพ้ด้วย เราลองแปลไฟล์ข้อความของแอปด้วยสี่โมเดลบน Workers AI ทุกตัวเก็บตัวแปรไว้ครบทั้ง 580 จุด",
 "cards": ["ai-batch", "vibe"],
 "sources": [
  {"t": "tencent/Hy-MT3-7B · Hugging Face", "u": "https://huggingface.co/tencent/Hy-MT3-7B"},
  {"t": "[2611.27673] Hy-MT3: More Accurate, Robust and Practical Multilingual Translation Models in the Wild", "u": "https://arxiv.org/abs/2611.27673"},
  {"t": "tencent/Hy-MT3-1.8B-GGUF · Hugging Face", "u": "https://huggingface.co/tencent/Hy-MT3-1.8B-GGUF"},
  {"t": "GitHub - Tencent-Hunyuan/Hy-MT3 · GitHub", "u": "https://github.com/Tencent-Hunyuan/Hy-MT3"},
  {"t": "Pricing · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/platform/pricing/"},
  {"t": "deepseek-v4.1-flash-1017 (DeepSeek) · Cloudflare AI docs · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/"},
  {"t": "qwen3.8-27b (Qwen) · Cloudflare AI docs · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/"}
 ],
 "card": {"big": "Graded by a model it beat", "sub": "Hy-MT3, Thai, and 580 placeholders"}}
---
Tencent released Hy-MT3 on 24 November 2026: three translation models, 1.8B, 7B and 30B-A3B parameters, under the Apache-2.0 licence, covering 102 languages [1]. Thai, Khmer, Burmese, Lao and Vietnamese are all on the list [1][2]. The smallest one, packed for llama.cpp (a program that runs models on an ordinary laptop), is a 1.35 GB file [3]. The model card claims the 30B-A3B model beats DeepSeek V4.1 Flash, Qwen3.8-Max and Kimi K3.1 Pro at translation [1]. The report behind that claim grades every model with two judge models, and one of them is DeepSeek V4.1 Flash [2].

## The file sizes fit a laptop, the context fits a page

GGUF is the file format llama.cpp loads; Q4_K_M and Q8_0 are two levels of compression, Q4 smaller and a little less exact. Sizes as Hugging Face lists them on 30 November 2026 [3]:

| Model | Q4_K_M | Q8_0 |
| --- | --- | --- |
| Hy-MT3-1.8B | 1.35 GB | 1.91 GB |
| Hy-MT3-7B | 5.15 GB | 8.73 GB |
| Hy-MT3-30B-A3B | 19.50 GB | 32.79 GB |

"30B-A3B" means 30 billion parameters in all, 3 billion active for each token (a token is a word or part of one), so it runs faster than its size suggests but still needs the memory for all 30. Each model reads at most 8,192 tokens at a time and has no default system prompt [1]. A long document goes in by sections.

## Half of each score comes from a model in the race

The report scores translations with TransRubric, Tencent's own method: a language model reads the source, the translation and a rubric, lists the errors, and gives 0 to 100 [2]. In the report each score is the average of two judges, DeepSeek-V4.1-Flash and Qwen3.5-397B-A17B [2]. DeepSeek V4.1 Flash is also one of the models Hy-MT3 is ranked above [1][2]. So one judge grades its own answers beside its rivals'; how much that moved these numbers is unknown.

Tencent checked TransRubric against human ratings on the WMT26 metrics task, and it came out first there with Gemini 3.6 Flash as its judge, a different model from the two used for the rankings [2]. The general score averages FLORES-200 over 33 languages in all 1,056 directions, plus three other sets [2]. A Thai-only number for Hy-MT3 against the DeepSeek model you can call today did not turn up in what we read.

The one table graded by people is game text, built with the Honor of Kings team: Hy-MT3-30B-A3B broke a placeholder in 0.08% of samples, tied with Gemini 3.1 Pro [2].

## What we measured: Thai app strings on four Workers AI models

A placeholder is the part of an app string the code fills in, like `{name}` or `%d`. A translation that changes `{name}` to `{ชื่อ}` breaks the screen. We took the structured-data prompt from Tencent's own model card [1], gave it a 20-line English JSON string file for a food shop app (with `{count}`, `{{amount}}`, `#{orderId}`, `%s`, `%(allergens)s`, `<b>`, a link, and a plural rule), and asked for Thai. Ten runs per model, on 30 November 2026 from 06:40 Bangkok, reply allowance 16,384 tokens (4,096 for DeepSeek, which used under 460):

| Model on Workers AI | Answers of 10 | Strings with every placeholder intact | Median seconds | Median output tokens | Cost per 1,000 files |
| --- | --- | --- | --- | --- | --- |
| DeepSeek V4.1 Flash 1017 | 10 | 200 of 200 | 3 | 448 | US$0.57 |
| Gemma 4 26B | 10 | 200 of 200 | 69 | 3,478 | US$1.09 |
| GLM-5.3 | 8 | 160 of 160 | 54 | 8,998 | US$39.80 |
| Qwen3.8 27B | 1 | 20 of 20 | 82 | 3,345 | US$10.94 |

Cost uses the prices on Cloudflare's pricing page read the same morning [5] and the median run. The two GLM-5.3 runs that failed spent the whole 16,384 tokens thinking and returned nothing; nine Qwen3.8 27B [7] runs ended in HTTP 408, a timeout. Every answer that arrived was valid JSON with the same 20 keys, all in Thai.

```chart
{"title": "Seconds for one 20-line Thai string file", "unit": " s", "lower_is_better": true,
 "rows": [["DeepSeek V4.1 Flash", 3], ["GLM-5.3", 54], ["Gemma 4 26B", 69], ["Qwen3.8 27B", 82]],
 "note": "Median of the runs that answered, measured 30 November 2026 from Chiang Rai."}
```

So on this test the placeholder problem the report measures for games did not show up in any model; time, cost and failed calls did. DeepSeek V4.1 Flash also gave the same Thai, word for word, in all ten runs for 10 of the 20 lines. GLM-5.3 did that for 2 lines and Gemma 4 for 3. A stable answer makes a shorter change list each time a string file is translated again.

## Checking placeholders before a translation ships

The test that scored the runs above is short enough to run on every translated file:

```python
import json, re
PH = re.compile(r"\{\{\w+\}\}|\$\{\w+\}|#\{\w+\}|\{\w+\}|%\(\w+\)s|%[sd]|</?\w+[^>]*>")

def broken(src_path, out_path):
    src, out = json.load(open(src_path)), json.load(open(out_path))
    if sorted(src) != sorted(out):
        return ["keys differ"]
    return [k for k in src if sorted(PH.findall(src[k])) != sorted(PH.findall(out[k]))]

print(broken("en.json", "th.json") or "all placeholders intact")
```

A line it prints goes back for another run or a person.

Hy-MT3 itself we did not run today, so its result on these strings is unknown. The 1.8B file is the one to try first if text must stay on your own machine: it loads in llama.cpp, and Tencent publishes the prompts for glossaries, style and structured data on the model card [1][4]. For Thai app strings on Workers AI today, DeepSeek V4.1 Flash [6] answered in 3 seconds for well under a US cent a file [5], with the check above as the gate.
