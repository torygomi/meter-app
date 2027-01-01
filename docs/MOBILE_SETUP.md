# Android 앱 1차 구현 기록

작업 브랜치: `rebuild/capacitor-foundation`

기존 `index.html`은 보존하고, 새 앱은 `mobile/`에 독립 프로젝트로 구성했습니다. 웹 화면은 Vite로 빌드하고 Capacitor 9로 Android 앱에 포함합니다.

카메라 입력은 `@capacitor/camera`, 온디바이스 OCR은 `@capacitor-mlkit/text-recognition`을 사용합니다. OCR은 `Script.Latin`으로 호출해 숫자 인식을 우선하며, 인식 결과는 저장 전 검침원이 확인하도록 구성했습니다.

현재 단계는 프로젝트 골격과 OCR 호출 경로를 만드는 단계입니다. Android Studio에서 실제 빌드/기기 실행 검증은 개발 PC에서 의존성 설치 후 진행해야 합니다. 실제 사진 테스트 전에는 OCR 정확도를 보장하지 않습니다.
