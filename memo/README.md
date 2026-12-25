# 싱크메모 2.0 (독립 앱)

PC와 휴대폰 브라우저에 설치해 쓰는 메모장입니다. 주소: https://revese4-beep.github.io/Photopair/memo/

설정 없이 열면 그 기기에만 저장됩니다. 내 Firebase 프로젝트를 연결하면 기기끼리 동기화됩니다.

## 동기화 설정 (PC에서 한 번)

1. https://console.firebase.google.com 에서 새 프로젝트를 만듭니다. 결제 정보 없이 무료 요금제(Spark)로 됩니다.
2. 프로젝트 개요의 웹(</>) 아이콘 → 별칭 입력 → Register app → `firebaseConfig` 복사
3. Security > Authentication → Sign-in method → Google 사용 설정 → Save
4. Security > Authentication → Settings → Authorized domains → Add domain → `revese4-beep.github.io`
5. Databases & Storage > Firestore → Create database → 위치 선택(서울은 asia-northeast3) → Production mode → Create
6. Firestore의 Rules 탭 → `firestore.rules` 내용을 붙여넣고 Publish
7. 싱크메모 → 설정 → 동기화 [연결] → 2번 내용 붙여넣기 → [구글로 로그인]
8. 설정 → [링크 복사] → 휴대폰에서 그 링크를 열고 같은 계정으로 로그인

되돌리기: 설정 → 로그아웃 → 연결 정보 지우기. 저장소까지 없애려면 Firebase 콘솔에서 프로젝트를 삭제합니다.

## 다시 빌드

`cd src && npm install && npm run build` (결과: `sync.js`). 앱 파일을 고치면 `sw.js`의 CACHE 이름을 올립니다.
