{"title": "Qwen4-35B-A3B is 57B parameters; 11.5 GB of its 4-bit file can stay on disk", "title_th": "Qwen4-35B-A3B มีพารามิเตอร์จริง 57 พันล้านตัวในไฟล์ และ 11.5 GB ของไฟล์ 4 บิตเป็นตาราง n-gram ที่ llama.cpp อ่านจากดิสก์โดยไม่โหลดเข้า RAM", "date": "2026-12-07", "beat": "models",
 "dek": "Alibaba's new open model carries a 20-billion-parameter n-gram table beside its 35 billion. We read the GGUF files: the 4-bit download is 33 to 35 GB, up to 13 GB more than Qwen3.6-35B-A3B, and 11.5 GB of it can stay on disk.",
 "dek_th": "โมเดลเปิดตัวใหม่ของ Alibaba มีตาราง n-gram ขนาด 20 พันล้านพารามิเตอร์เพิ่มจาก 35 พันล้านตามชื่อ เราอ่านหัวไฟล์ GGUF แล้วพบว่าไฟล์ 4 บิตหนัก 33 ถึง 35 GB มากกว่า Qwen3.6 ชื่อเดียวกันราว 13 GB แต่ส่วน 11.5 GB ในนั้นวางไว้บนดิสก์ได้",
 "cards": ["ai-own", "ai-assistant"],
 "sources": [
  {"t": "Qwen/Qwen4-35B-A3B · Hugging Face", "u": "https://huggingface.co/Qwen/Qwen4-35B-A3B"},
  {"t": "ggml-org/Qwen4-35B-A3B-GGUF · Hugging Face", "u": "https://huggingface.co/ggml-org/Qwen4-35B-A3B-GGUF"},
  {"t": "unsloth/Qwen4-35B-A3B-GGUF · Hugging Face", "u": "https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF"},
  {"t": "unsloth/Qwen3.6-35B-A3B-GGUF · Hugging Face", "u": "https://huggingface.co/unsloth/Qwen3.6-35B-A3B-GGUF"},
  {"t": "model: qwen4 by ngxson · Pull Request #33626 · ggml-org/llama.cpp · GitHub", "u": "https://github.com/ggml-org/llama.cpp/pull/33626"},
  {"t": "Qwen/Qwen4-35B-A3B | vLLM Recipes", "u": "https://recipes.vllm.ai/Qwen/Qwen4-35B-A3B"},
  {"t": "README-tokenizer.md · Qwen/Qwen4-35B-A3B at main", "u": "https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/README-tokenizer.md"}
 ],
 "card": {"big": "35B on the label, 57B in the file", "sub": "Qwen4's n-gram table, measured"}}
---
Alibaba's Qwen team put Qwen4-35B-A3B on Hugging Face on 3 December 2026, under the Apache-2.0 licence: the first open-weights model of the Qwen4 series, with image and video input and a context window of 1,048,576 tokens (a token is a word or part of one) [1]. The name says 35 billion parameters, 3 billion of them active for each token. The model card adds two parts the name leaves out: a 20-billion-parameter n-gram embedding and a 2-billion-parameter MTP module [1]. The repository's own count, read on 7 December 2026, is 56,823,261,843 parameters, 113.6 GB in 16-bit form [1].

## The extra 20 billion is a lookup table

An n-gram embedding is a table with a learned row for each common pair or triple of tokens: 10 million rows, looked up at layer 2 [1]. Per token the model looks up only the rows for the tokens just read, not the whole table, so it adds memory on disk and very little arithmetic. Qwen describes it as quality without extra compute or accelerator memory [1]. The MTP module (multi-token prediction) guesses the next few tokens ahead so the main model can check several at once, which speeds up output; llama.cpp ships it as a separate optional file [2].

## What we measured: the 4-bit downloads, tensor by tensor

GGUF is the file format llama.cpp loads; Q4_K_M is its usual 4-bit compression. A GGUF file starts with a header listing every tensor (a block of weights), its shape and its compression type. We read the first 50 MB of each file with HTTP range requests, summed the tensors by group, and compared the total with the file sizes Hugging Face lists, on 7 December 2026:

| Q4_K_M build | Download | N-gram table | Everything else |
| --- | --- | --- | --- |
| Qwen4-35B-A3B, ggml-org [2] | 32.90 GB | 11.52 GB | 21.38 GB |
| Qwen4-35B-A3B, Unsloth UD [3] | 35.18 GB | 11.52 GB | 23.66 GB |
| Qwen3.6-35B-A3B, Unsloth UD [4] | 22.13 GB | none | 22.13 GB |

Both Qwen4 builds store the table the same way: 20.48 billion parameters at IQ4_NL, a 4.5-bit format, 11.52 GB. In the ggml-org build the experts (the 256 small sub-networks a mixture-of-experts model picks 8 from per token) come to 32.21 billion parameters in 18.12 GB at Q4_K [2]. Leave the table out and Qwen4 at 4 bits is about the size of Qwen3.6 at 4 bits; download it and it is 13 GB more.

```chart
{"title": "4-bit download, gigabytes", "unit": " GB", "lower_is_better": true,
 "rows": [["Qwen3.6-35B-A3B (Unsloth UD)", 22.13], ["Qwen4-35B-A3B without the table (ggml-org)", 21.38], ["Qwen4-35B-A3B (ggml-org)", 32.90], ["Qwen4-35B-A3B (Unsloth UD)", 35.18]],
 "note": "Sizes from Hugging Face and the GGUF headers, read 7 December 2026."}
```

## The table can stay on disk

The ggml-org card says that under llama.cpp's default `--lazy-mode auto` the n-gram table is read from disk on demand and does not sit in RAM [2]. Unsloth's card says the same of its own app and gives a 3-bit build running in 18 GB of RAM [3]. So the memory to plan for is the "everything else" column, about 21 to 24 GB at 4 bits, plus the context cache, while the disk needs the full 33 to 35 GB. On a 32 GB machine that is the difference between fitting and not. We did not run the model today; its speed with the table on a laptop SSD, and on a slow disk, is unknown.

Support arrived in llama.cpp with pull request 33626, merged on 3 December 2026 at 18:18 UTC; the first build that contains it is b12969 [5]. A llama.cpp, Ollama or LM Studio older than that does not load the file. ggml-org rebuilt its GGUF repository the day after release and moved the first files to a separate repository ending "-old"; the current repository is the one the table above reads [2].

On a server, vLLM's recipe for the FP8 build turns on the MTP head with three speculative tokens and a 4-bit key-value cache, which it gives as about 3.6 times smaller than 16-bit [6]. The recipe's command also needs `--trust-remote-code`, which runs Python from the model repository; read that code before a production server loads it.

## A tokenizer detail for apps that pass user text through

Qwen ships its own tokenizer in Python and a Jinja chat template "for backward compatibility only" [7]. llama.cpp and most hosts use the template. Qwen's example shows the difference: a user message containing the text `<think>` becomes one sequence of tokens under the reference tokenizer and a different one under the template [7]. Qwen writes that this should not drastically change answers [7]. An app that pastes web pages, emails or chat logs into the prompt meets strings like that; test those inputs on the host you deploy to.

## Trying it

For one machine with 32 GB of RAM and 40 GB of free disk, the ggml-org Q4_K_M build on llama.cpp b12969 or later is the smallest place to start [2][5]. For anything that answers customers, compare it against the model you run now on your own prompts first: the benchmark chart on the model card cites Artificial Analysis, Mercor and Qwen's own Work360 set [1], and none of those is your data.
