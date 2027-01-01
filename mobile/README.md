# Android 계량기 검침 앱 (초기 기반)

기존 `index.html`의 동·라인·층 구성, 난방/온수/냉수 구분, 검침값 저장 개념을 별도 Android 앱 프로젝트로 옮기는 첫 단계입니다.

## 개발 환경
- Node.js 20 이상 권장
- Android Studio 및 Android SDK
- JDK 21 (Capacitor 9 환경 기준)

## 설치 및 Android 프로젝트 생성
```bash
cd mobile
npm install
npm run android:add
npm run android:sync
npm run android:open
```

Android Studio에서 기기를 연결하거나 에뮬레이터를 선택한 뒤 실행합니다.

## 현재 구현
- 동/라인/층 선택 및 기존 동별 층수 설정 반영
- 난방/온수/냉수 검침 탭
- 카메라 촬영 및 갤러리 선택
- ML Kit Text Recognition을 이용한 기기 내 OCR 호출
- OCR 결과를 검침원이 확인하고 직접 수정한 뒤 저장
- 휴대폰 로컬 저장 및 검침 내역 표시

## 아직 구현되지 않은 항목
- 실제 세대별 라인/호수 배치 완전 이관 (기존 원본의 방 생성 규칙을 다음 단계에서 정확히 이식)
- 숫자 표시창 자동 크롭/원근 보정 및 계량기별 소수부 처리
- 전월 JSON 가져오기 및 이전 지침 비교
- 오프라인 큐와 서버 동기화
- Dropbox 사진 업로드 및 사무실 Excel 내보내기
- 서명 APK 생성

## OCR 참고
현재는 OCR 전체 텍스트에서 숫자 후보를 골라 검침원에게 제시하는 초기 연결 단계입니다. 숫자 후보를 자동 확정하지 않습니다. 실제 계량기 사진을 이용한 테스트 후 표시창 영역 검출, 후보 점수화, 계량기별 숫자 규칙을 개선해야 합니다.

Android에서 실행해야 ML Kit 네이티브 OCR이 작동합니다. 브라우저 미리보기에서는 OCR 기능이 동작하지 않습니다.
