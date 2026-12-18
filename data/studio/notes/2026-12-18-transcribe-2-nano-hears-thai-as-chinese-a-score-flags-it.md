{"title": "Cohere's open Transcribe 2 Nano hears Thai as Chinese; its own score flags all 8 clips", "title_th": "Transcribe 2 Nano โมเดลถอดเสียงแบบเปิดของ Cohere ฟังภาษาไทยเป็นภาษาจีนโดยไม่แจ้งข้อผิดพลาด แต่คะแนนความมั่นใจของมันเองจับได้ครบทั้ง 8 คลิป",
 "date": "2026-12-18", "beat": "models",
 "dek": "Cohere's 450M speech model ran 36 times faster than real time on a 2022 Mac and matched its card on 28 of 28 clips. Thai is not one of its 14 languages: it returned Chinese or Vietnamese, and a score of its own catches that.",
 "dek_th": "โมเดลถอดเสียงขนาด 450M ของ Cohere รันบน Mac ชิป M2 ปี 2022 ได้เร็วกว่าเวลาจริง 36 เท่า และถอดคลิปทดสอบได้ตรงกับที่ผู้พัฒนาเผยแพร่ครบ 28 จาก 28 คลิป แต่ภาษาไทยไม่อยู่ใน 14 ภาษาที่รองรับ พอป้อนเสียงไทยเข้าไป มันตอบกลับเป็นภาษาจีนหรือเวียดนาม ซึ่งคะแนนความมั่นใจของโมเดลเองบอกได้",
 "cards": ["ai-assistant", "ai-line", "ai-batch"],
 "sources": [
  {"t": "Cohere Transcribe 2: Open-Weight Speech Recognition | Cohere", "u": "https://cohere.com/blog/transcribe-2"},
  {"t": "CohereLabs/cohere-transcribe-2.0-nano · Hugging Face", "u": "https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano"},
  {"t": "CohereLabs/cohere-transcribe-2.0 · Hugging Face", "u": "https://huggingface.co/CohereLabs/cohere-transcribe-2.0"},
  {"t": "tests/samples.json · CohereLabs/cohere-transcribe-2.0-nano at main", "u": "https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano/blob/main/tests/samples.json"}
 ],
 "card": {"big": "Thai in, Chinese out", "sub": "Cohere Transcribe 2 Nano, measured on a MacBook"}}
---
Cohere published Transcribe 2 on 7 December 2026: two open speech-to-text models, a 2B one and a 450M "Nano", both under the Apache 2.0 licence, which allows commercial use [1][2][3]. Both cover 14 languages: English, French, German, Italian, Spanish, Portuguese, Greek, Dutch, Polish, Arabic, Mandarin, Japanese, Korean and Vietnamese [2][3]. Thai, Lao, Burmese and Khmer are not on the list. We ran Nano on a Mac with Apple's M2 chip (2022) and 16 GB of memory on 18 December 2026 to see two things: whether it does on a laptop what its card says, and what it does with a language it was not trained on.

## On a laptop it gives the card's own words, 36 times faster than speech

The Nano card ships 28 test clips, two per language, from FLEURS (a public set of people reading sentences aloud), with the transcript Cohere's own run produced for each [4]. We ran every clip three times with the card's code, transformers 5.27.1 and PyTorch 2.16.0 on the Mac's GPU, and took the median time.

| Measure | Result |
| --- | --- |
| Model file | 912 MB |
| Time to load | 2.4 s |
| Audio in the 28 clips | 488.4 s |
| Time to transcribe them (sum of medians) | 13.5 s |
| Speed | 36 times faster than real time |
| Transcripts identical to the card's, word for word | 28 of 28 |

The card's own score for Nano is a 4.51% word error rate averaged over 14 languages on FLEURS, against 2.99% for the 2B model [2]. Word error rate is the share of words a transcript gets wrong. For a shop recording LINE voice notes or a clinic transcribing calls in English or Vietnamese, the laptop is enough; no paid API and no GPU server.

## Thai audio comes back as Chinese or Vietnamese, with no error

We made eight Thai sentences with the Thai voice built into macOS, a synthetic voice, each 3.2 to 5.0 seconds long: ordinary lines about rain in Chiang Rai, a coffee shop's hours, a receipt sent by LINE. Three English sentences in a macOS English voice served as a control. Each went to Nano with the language left on automatic.

| What was said | What Nano returned |
| --- | --- |
| วันนี้ฝนตกหนักที่เชียงราย ถนนหลายสายน้ำท่วม | 欢迎粉丝涂披青蔡,他暖来晒南宫。 |
| ราคาข้าวเหนียวมะม่วงจานละหกสิบบาท | 拉开泡沫沫沫蘸了,喝食吧。 |
| กรุณาส่งใบเสร็จมาทางไลน์ภายในวันศุกร์นี้ | Corona sống bay sệt mà thang lái pai này quan súc nhỉ? |
| ช่วยเช็กหน่อยว่าเว็บไซต์ล่มหรือเปล่า | 注意책内容は website 論, reply. |

Of the eight, five came back as Chinese characters, one as Vietnamese and two as a mix of scripts. None contained a single Thai letter. Every call returned normally, with punctuation, in about a quarter of a second. Setting the language to Vietnamese or Chinese only changed which wrong script came back. The three English sentences came back right, word for word.

The card says automatic language detection is weaker on clips under 4 seconds and asks for the language to be set on short ones [2]. Five of our eight Thai clips were 4 seconds or longer and failed the same way, and Thai cannot be set: it is not one of the options.

## The model's own confidence separates Thai from the 14 languages

A model like this writes its transcript one token (a word or part of one) at a time and gives each a probability. Averaging the logarithm of those probabilities gives one number per clip: near 0 means the model was sure of every token, more negative means it was guessing. We computed it for all 39 clips.

```chart
{"title": "Average token log-probability per clip, Cohere Transcribe 2 Nano", "unit": "", "lower_is_better": false,
 "rows": [["English, synthetic (best of 3)", -0.001], ["English, synthetic (worst of 3)", -0.005], ["FLEURS, 14 languages (best of 28)", -0.0003], ["FLEURS, 14 languages (worst of 28)", -0.132], ["Thai, synthetic (best of 8)", -0.364], ["Thai, synthetic (worst of 8)", -0.654]],
 "note": "Measured 18 December 2026 on an Apple M2, language on automatic, greedy decoding. Higher (nearer 0) means more confident."}
```

Every supported clip scored -0.132 or higher; every Thai clip scored -0.364 or lower. A cutoff at -0.25 sorts all 39 correctly. This is 39 clips and one synthetic Thai voice, so the cutoff is a starting point to tune on your own recordings, not a constant. The score costs nothing extra, since the model computes it while decoding:

```python
inputs = processor.apply_transcription_request(path, language=None).to(model.device, dtype=model.dtype)
out = model.generate(**inputs, return_dict_in_generate=True, output_scores=True)
scores = model.compute_transition_scores(out.sequences, out.scores, normalize_logits=True)[0]
confidence = float(scores[torch.isfinite(scores)].mean())
text = processor.decode(out.sequences, skip_special_tokens=True,
                        audio_chunk_index=inputs["audio_chunk_index"])[0]
if confidence < -0.25:
    text = None  # send to a person, or to a model that lists the language
```

## The score misses a repeated sentence, which is in the card's own samples

One of the card's 28 published transcripts, a 25-second Portuguese clip, says its sentence twice: once cut short, then whole [4]. Our run on the Mac gave the same doubled text. Against the reference its word error rate is 92%, yet its confidence is -0.005, among the most sure of all 28. Confidence measures how sure the model is of each next token, and a repeat is easy to be sure of.

A second check catches it: look for any run of eight words that appears twice in one transcript. On the 28 clips it flags this one and no other.

```python
def repeats(text, n=8):
    words, seen = text.lower().split(), set()
    for i in range(len(words) - n + 1):
        run = tuple(words[i:i + n])
        if run in seen:
            return True
        seen.add(run)
    return False
```

It counts words by spaces, so for Chinese and Japanese, which are written without them, count characters instead.

## What to do with it

- For audio in any of the 14 languages, Nano runs on an ordinary Mac with no service bill; the 2B model scores better and is 4.3 GB on disk [3].
- For Thai, Lao, Burmese or Khmer audio, use a model whose card lists the language. Nano does not refuse them; it writes something else.
- Where users can send any language, as on a LINE account, save the confidence score with every transcript and route anything under your cutoff to a person.
- Run the repeat check on every transcript before it reaches a database or a customer.
