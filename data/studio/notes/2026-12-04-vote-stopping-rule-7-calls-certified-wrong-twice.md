{"title": "When to stop asking a model again: 238 calls instead of 400, and 2 wrong answers passed", "title_th": "ถามโมเดลซ้ำแล้วควรหยุดเมื่อไร: ใช้ 238 ครั้งแทน 400 แต่ปล่อยคำตอบผิดผ่านไป 2 ข้อ", "date": "2026-12-04", "beat": "models",
 "dek": "A paper from 2 December says when to stop asking a model the same question. On 20 word problems with Llama 3.1 8B it cut calls by 40%, passed 13 right and 2 wrong answers, and flagged the 5 the model could not settle.",
 "dek_th": "งานวิจัยที่ออกเมื่อ 2 ธันวาคมบอกว่าควรหยุดถามโมเดลซ้ำเมื่อไร เราลองกับโจทย์ปัญหา 20 ข้อบน Llama 3.1 8B จำนวนการเรียกลดลง 40% รับรองคำตอบถูก 13 ข้อ ผิด 2 ข้อ และชี้ 5 ข้อที่โมเดลตอบไม่ลงตัว",
 "cards": ["ai-assistant", "ai-batch", "ai-own"],
 "sources": [
  {"t": "[2612.04034] Sequential Stopping Rules for LLM Reasoning", "u": "https://arxiv.org/abs/2612.04034"},
  {"t": "[2203.11171] Self-Consistency Improves Chain of Thought Reasoning in Language Models", "u": "https://arxiv.org/abs/2203.11171"},
  {"t": "[2510.17472] Certified Self-Consistency: Statistical Guarantees and Test-Time Training for Reliable Reasoning in LLMs", "u": "https://arxiv.org/abs/2510.17472"},
  {"t": "Pricing · Cloudflare Workers AI docs", "u": "https://developers.cloudflare.com/workers-ai/platform/pricing/"},
  {"t": "deepseek-v4.1-flash-1017 (DeepSeek) · Cloudflare AI docs", "u": "https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/"}
 ],
 "card": {"big": "When to stop asking again", "sub": "7 calls, 2 wrong answers certified"}}
---
Asking a model the same question several times and taking the most common answer is called self-consistency [2]. Most apps that do it pick a fixed number, often 3 or 5. A paper posted on 2 December 2026 gives a rule for when to stop asking instead [1], building on an earlier certificate by Cordero-Encinar and Duncan [3]. We ran it this morning on 20 word problems, 20 answers each, from Llama 3.1 8B on Cloudflare Workers AI. It used 238 calls where a fixed 20 used 400, settled 15 questions, and 2 of those 15 answers were wrong.

## Five matching answers can never pass; seven can

The rule tracks a score, an e-value: a number that starts at 1, grows when the leading answer gets another vote and shrinks when the runner-up does. The paper's version mixes over every possible lead size with a uniform weight [1]. You stop when the score reaches 1 divided by the error rate you accept. At 5%, that is 20. The guarantee: if the leader is not the model's most likely answer, the score reaches 20 less than 5% of the time, however many more answers you ask for.

| Answers so far, all the same | Score | Stop at 5%? |
| --- | --- | --- |
| 3 | 3.75 | no |
| 5 | 10.5 | no |
| 6 | 18.1 | no |
| 7 | 31.9 | yes |
| 9 to 1 | 18.5 | no |
| 15 to 2 | 107 | yes |

So "ask five times, take the majority" never meets a 5% bar, even when all five agree. Seven agreeing answers is the floor. The paper ran Claude Haiku 4.5 on 60 GSM8K problems (a set of school maths word problems), and it stopped at a median of 7 votes there too [1].

## Our run: 20 problems, Llama 3.1 8B, 20 answers each

Measured 4 December 2026, 06:39 to 06:45 Bangkok, 400 calls to `@cf/meta/llama-3.1-8b-instruct-fast` with no temperature set (the platform default, which its docs page does not give for this id). Each prompt was a word problem we wrote, with the right answer computed in Python, plus "Think step by step, then end with a line 'Answer: N'". 15 of 400 replies had no answer line and counted as no vote. We then replayed the same recorded answers through each way of voting, in the order they came back:

| Method | Right | Wrong | Tie or not settled | Calls |
| --- | --- | --- | --- | --- |
| One answer | 277 of 400 | 123 of 400 | – | 1 each |
| Majority of 3 | 12 | 3 | 5 | 60 |
| Majority of 5 | 14 | 3 | 3 | 100 |
| Majority of 20 | 15 | 4 | 1 | 400 |
| Stopping rule, at most 20 | 13 | 2 | 5 | 238 |

Ten questions stopped at 7 calls, the floor. Five took 11 to 15. Five never reached 20 and came back unsettled.

## Unsettled questions are the ones the model gets wrong

The rule's useful output is the list it refuses to settle. On the 15 it settled, single answers were right 248 times of 300. On the 5 it did not, 29 times of 100.

```chart
{"title": "Single answers right, Llama 3.1 8B", "unit": "%", "lower_is_better": false,
 "rows": [["15 questions the rule settled", 83], ["5 questions it did not", 29]],
 "note": "248 of 300 and 29 of 100 answers. Measured 4 December 2026, 20 answers per question."}
```

The five: a free-pen offer (right answer 23; the most common answer 21, 5 votes of 20), empty chairs in a last row (4 and 19 tied at 5 votes each), egg trays (14 against 15), handshakes (12 against 13, 12 votes to 8) and a digit count (9 of 20 replies ran out of tokens). A majority of 20 got two of them right anyway; the rule declined to call them, which costs a second opinion, not a wrong answer.

## Certified means most likely, not right

Two settled answers were wrong. A clock that gains 4 minutes a day, set at noon on 1 March: 30 days to noon on 31 March, so 120 minutes. The model counted 31 days and said 124, 17 times of 20. A printer pausing after every 150 pages: the model added a pause after the last batch and said 36 instead of 34, 14 times of 20. Both papers say this plainly: the rule finds the model's mode, its most likely answer [1][3]. The Haiku run in the paper certified 59 of 60 problems, one of them with a wrong answer [1]. A model that is consistently wrong passes.

## The second opinion cost less than the votes

We sent all 20 problems, 3 times each, to DeepSeek V4.1 Flash on Workers AI [5]. 55 calls answered (5 hit the per-minute rate limit) and all 55 were right, the 5 unsettled problems and the 2 certified-wrong ones included.

Llama wrote 287 output tokens (the word pieces a model is billed by) per answer on average, DeepSeek 218. Workers AI lists Llama 3.1 8B variants at $0.266 to $0.827 per million output tokens and DeepSeek V4.1 Flash at $1.20 [4], read 4 December 2026. The id we called is not on the pricing page under its own name, so its exact price is unknown. At those listed prices, the 7 calls of the fastest stop cost 2 to 6 times one DeepSeek answer in output tokens. Voting pays where the small model is the only one you can run, on your own machine or offline.

## The code

The score has a closed form for whole vote counts. This replays our recorded answers to the same stops as the table above:

```python
from collections import Counter
from math import comb, factorial

def e_value(lead, second):
    n = lead + second
    return factorial(lead) * factorial(second) / factorial(n + 1) * sum(comb(n + 1, j) for j in range(lead + 1))

def vote(ask, max_calls=20, eps=0.05):
    votes = Counter()
    for calls in range(1, max_calls + 1):
        answer = ask()
        if answer is not None:
            votes[answer] += 1
        top = votes.most_common(2) + [(None, 0), (None, 0)]
        if top[0][1] and e_value(top[0][1], top[1][1]) >= 1 / eps:
            return top[0][0], calls
    return None, max_calls
```

`ask` calls the model once and returns its parsed answer, or `None`. A `None` result after `max_calls` is the question to send to a bigger model or a person.
