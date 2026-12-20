{"title": "NASA's free rain map runs six hours behind; a missing frame still answers 200", "title_th": "แผนที่ฝนฟรีของ NASA ช้ากว่าเวลาจริงหกชั่วโมง ส่วนภาพที่ยังไม่มีก็ยังตอบกลับเป็น 200", "date": "2026-12-05", "beat": "automation",
 "dek": "Measured from Thailand this morning: NASA GIBS's newest IMERG rain frame was 6 h 8 min old, Himawari-9 clouds 28 min. A time with no picture returns an empty PNG and status 200. Ask for the list of times first.",
 "dek_th": "วัดจากประเทศไทยเช้านี้: ภาพฝน GPM IMERG ล่าสุดบน NASA GIBS เก่าไป 6 ชั่วโมง 8 นาที ส่วนภาพเมฆจาก Himawari-9 เก่า 28 นาที ถ้าขอภาพของเวลาที่ไม่มีข้อมูล เซิร์ฟเวอร์จะส่ง PNG เปล่ากลับมาพร้อมสถานะ 200 จึงควรถามรายการเวลาที่มีอยู่จากเซิร์ฟเวอร์ก่อนทุกครั้ง",
 "cards": ["data-crawl", "ai-automation", "bots"],
 "card": {"big": "NASA rain map: six hours behind", "sub": "Clouds 30 minutes; a missing frame still answers 200"},
 "sources": [
  {"t": "Access Basics - Global Imagery Browse Services (GIBS)", "u": "https://nasa-gibs.github.io/gibs-api-docs/access-basics/"},
  {"t": "Available Visualizations - Global Imagery Browse Services (GIBS)", "u": "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/"},
  {"t": "IMERG: Integrated Multi-satellitE Retrievals for GPM | NASA Global Precipitation Measurement Mission", "u": "https://gpm.nasa.gov/data/imerg"},
  {"t": "Meteorological Satellite Center (MSC) | Himawari-8/9 Imager (AHI)", "u": "https://www.data.jma.go.jp/mscweb/en/himawari89/space_segment/spsg_ahi.html"},
  {"t": "Observatory · ARUN", "u": "https://nanobotco.github.io/arun/observatory/"}
 ]}
---
NASA's Global Imagery Browse Services (GIBS) serve satellite pictures of the whole Earth as map tiles and images; our requests this morning needed no key. Two layers matter to anyone drawing weather over Southeast Asia: `IMERG_Precipitation_Rate_30min`, an estimate of rain each half hour from the GPM satellites, and `Himawari_AHI_Band13_Clean_Infrared`, the Japanese Himawari-9 satellite's infrared picture of cloud tops every ten minutes. Our ARUN pages for Phnom Penh draw both [5]. This morning we measured how old each layer's newest frame is, and what the server sends when a page asks for a time it does not have.

## The rain frame is six hours old; the cloud frame half an hour

Measured 4 December 2026, 23:38 UTC (06:38 in Bangkok), from Chiang Rai, by asking GIBS for each layer's list of times:

| Layer | Frames | Newest frame | Age at 23:38 UTC |
|---|---|---|---|
| IMERG rain rate | every 30 min | 17:30 UTC | 6 h 8 min |
| Himawari-9 infrared clouds | every 10 min | 23:10 UTC | 28 min |

A rain frame's time is the start of its half hour, so the newest rain picture ended 5 h 38 min before we asked. NASA gives about 4 hours for IMERG's Early run, its fastest version [3], and GIBS gives 3.5 hours for its near-real-time layers in general [2]. Neither page names which IMERG run the GIBS layer draws; we measured the result, not the cause. A rain map built on this layer shows the morning's rain around lunchtime. For a storm happening now, the cloud layer is the current one.

## Frames arrive out of order, and a listed frame can come back empty

We then asked for the list of times every two minutes and requested the newest cloud pictures every 20 seconds, from 23:40 to 00:03 UTC.

- Rain: at 23:46 the list gained the 18:30 frame while 18:00 was still missing. Two minutes later 18:00 filled in. At 23:46 the newest rain frame was 5 h 16 min old.
- Clouds: the 23:20 frame first came back as a full picture at 23:51, 31 minutes after its start. Over the next 12 minutes the same request, already in the list, switched between the full picture (63,222 bytes) and the empty 334-byte PNG 14 times. The 23:30 frame did the same from 00:01.

```chart
{"title": "Age of the newest frame in the list", "unit": " min", "lower_is_better": true,
 "rows": [["Himawari-9 clouds, 23:51 UTC", 21], ["Himawari-9 clouds, 23:38 UTC", 28], ["IMERG rain, 23:48 UTC", 318], ["IMERG rain, 23:38 UTC", 368]],
 "note": "Minutes from the frame's start time to the moment we asked. Measured 4 December 2026 from Chiang Rai."}
```

A frame in the list of times can still come back empty on any single request.

## A time with no picture returns an empty PNG and status 200

We requested the same 512-pixel square over Thailand, Laos and Cambodia from the GIBS map service (WMS, the standard "give me a picture of this box" request), changing only `TIME`:

| TIME asked for | Status | Bytes | Visible pixels |
|---|---|---|---|
| 2026-12-04T17:30:00Z (newest rain frame) | 200 | 8,478 | 21,033 |
| 2026-12-04T18:30:00Z (not processed yet) | 200 | 1,096 | 0 |
| 2026-12-05 (today's date, no hour) | 200 | 1,096 | 0 |
| left out | 200 | 8,478 | 21,033 |

A page that builds its URL from the clock gets status 200 and a fully transparent picture. Nothing in the answer says the picture is empty. The page draws it, the map shows no rain, and a reader concludes it is dry. The same happens on the cloud layer: a frame ten minutes past the newest one came back as a 334-byte transparent PNG with status 200.

## Leaving TIME out gave different frames on the same morning

GIBS's documentation says a request without `TIME` gets the layer's default time [1]. Where that default comes from depends on which door you knock on. At 23:40 UTC the two lists of layers disagreed by an hour:

| Layer | Default in the WMTS list (tiles) | Default in the WMS list (pictures) |
|---|---|---|
| IMERG rain rate | 17:30 UTC | 16:30 UTC |
| Himawari-9 clouds | 23:00 UTC | 22:00 UTC |

Five identical Himawari requests without `TIME`, sent between 23:39 and 23:41 UTC, returned the 22:00 frame once, the 22:30 frame twice and the 23:10 frame twice (matched by file checksum against requests that named each time). A request without a time gets whichever default the server that answers it has at that moment.

## Seven days of cloud frames: 24 of 1,004 missing

We asked GIBS for every Himawari time from 28 November 00:00 UTC to the newest frame on 4 December, 23:10 UTC. At ten-minute steps that is 1,004 frames; the list had 980.

- 13 single gaps at 02:40 or 14:40 UTC, on six of the seven days. The Japan Meteorological Agency's page says the ten-minute cycle repeats except during housekeeping [4]; the page we read does not give the hours, so the link to these two slots is our reading of the pattern.
- One single gap at 01:40 on 30 November, one at 20:00 on 3 December, one at 08:00 on 4 December.
- One run of 8 frames, 15:00 to 16:10 UTC on 1 December: 80 minutes with no cloud picture.

A loop of the last few hours of cloud that assumes a frame every ten minutes asks for times that are not there, and gets the transparent 200 from the section above.

## The fix: ask for the list of times, then use only those

GIBS answers a "describe domains" request with the times it has between two instants [1]. One request per layer, before any picture:

```bash
B=https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0
L=IMERG_Precipitation_Rate_30min
curl -s "$B/$L/default/2km/all/2026-12-04T12:00:00Z--2026-12-05T00:00:00Z.xml"
```

The answer is a short XML file whose `Domain` element lists runs of times, start/end/step, separated by commas:

```xml
<Domain>2026-12-04T15:00:00Z/2026-12-04T17:30:00Z/PT30M</Domain>
```

The last run's end is the newest frame. In JavaScript:

```js
async function newestTime(layer, hoursBack = 12) {
  const end = new Date();
  const start = new Date(end - hoursBack * 3600e3);
  const iso = d => d.toISOString().slice(0, 19) + "Z";
  const url = `https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/1.0.0/${layer}` +
              `/default/2km/all/${iso(start)}--${iso(end)}.xml`;
  const xml = await (await fetch(url)).text();
  const domain = xml.match(/<Domain>([^<]*)<\/Domain>/)?.[1];
  if (!domain) return null;              // nothing in the window: say so on the page
  return domain.split(",").pop().split("/")[1];
}
```

Then:

- Put that time in every picture URL as `TIME=`, and print it on the map in the reader's own time zone: "rain to 00:30, Bangkok time" tells a reader what the picture covers.
- For the rain layer, look back at least 12 hours. A six-hour window this morning returned an empty list, because the newest frame was older than six hours.
- For a cloud loop, build the frames from the runs in the list, not from the clock, so housekeeping gaps drop out.
- Return `null` when the list is empty and show the reader that no recent frame exists, in place of an empty map.
- For the cloud layer over land, a fully transparent picture is a missing frame: every full cloud picture we received filled all 65,536 pixels of our 256-pixel square. Draw it to a canvas, count visible pixels, request it again, and fall back to the previous listed time if it is still empty.
- For the rain layer, an empty picture can also mean no rain in the box, so the pixel test does not separate dry from missing. We saw the switching on the cloud layer; we did not test the rain layer for it.

The ARUN Observatory page takes this route: it fetches each layer's list of times and states that the rain frame is usually five to six hours old [5].
