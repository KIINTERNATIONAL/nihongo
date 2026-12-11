# 일본어 한입 수업

시윤의 회화 위주 일본어 웹앱. 매일 아침 예약 작업이 새 수업을 올린다.
주소: https://kiinternational.github.io/nihongo/ (홈 화면에 추가해서 앱처럼 사용)

## 구조
- `index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest` — 앱 껍데기. 매일 바뀌지 않는다.
- `icons/` — `tools/make_icons.py`를 GitHub Actions(`icons.yml`)가 실행해서 만든다.
- `lessons/index.json` — 수업 목록 `[{"day":1,"date":"2026-12-11","topic":"인사·자기소개"}]`
- `lessons/NNN.json` — 하루치 수업 (001, 002 …). 매일 이 파일 하나 추가 + index.json에 한 줄 추가.

## 수업 JSON 스키마
일본어는 `漢字(かな)` 형식으로 쓰면 후리가나가 붙는다(반각 괄호). `ko` = 한글 발음, `mean` = 뜻.
- `day, date("2026년 12월 11일 금요일"), level, topic, goal, prev, next, nextTitle, tip`
- `hero: {jp, ko, mean}`
- `review: [quiz]` — 어제 단어 테스트 (없으면 [])
- `expressions: [{jp, ko, mean, when, reply?:[jp,ko,mean], casual?:[jp,ko,mean]}]`
- `words: [{jp, ko, mean, pos, kj:[[한자, 훈음, 읽기, 한글발음, "음"|"훈"]], ex:[jp,ko,mean], note?}]`
- `grammar: [{title, sub, rules:["**굵게** 가능"], ex:[[jp,ko,mean]]}]`
- `dialogue: {scene, a, b, lines:[["A"|"B", jp, ko, mean]], tips:[]}`
- `quiz: [{sec, q, jp?, o:[4개], a:정답 index, ex}]`
- `reading: {lines:[[jp,ko,mean]], q:quiz}`
- `writing: [{q, a:[[jp, ko, note?]]}]`
- `homework: [[제목, 설명]]`
