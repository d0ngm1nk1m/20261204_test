# 집밥 식단표 Supabase 연결

1. 저장할 Supabase 프로젝트의 SQL Editor에서 [setup.sql](setup.sql)을 실행합니다.
2. Auth 설정에서 익명 로그인을 활성화합니다. 사이트를 공개 운영할 경우 익명 가입의 남용 방지 설정도 함께 검토합니다.
3. 프로젝트의 Connect 화면에서 Project URL과 Publishable key를 복사해 [supabase-config.js](../supabase-config.js)에 입력합니다. 브라우저에 노출되는 파일에는 비밀 키를 입력하지 않습니다.
4. HTTP로 사이트를 열어 주간 식단표에서 메뉴를 바꿉니다. 저장 메시지가 나오면 새로고침해 변경을 확인합니다. 다른 브라우저 프로필에서는 별도의 식단표가 나옵니다.

접속 시 서울 기준 해당 주의 식단표를 불러옵니다. 아직 저장된 식단이 없으면 14개 추천 메뉴를 생성해 저장합니다. 같은 사이트 주소와 브라우저 프로필에서 익명 세션이 유지되는 동안 변경한 메뉴를 다시 불러올 수 있습니다. 두 탭이 같은 식단을 수정하면 이전 버전으로는 덮어쓸 수 없습니다.

[Supabase 익명 로그인 문서](https://supabase.com/docs/guides/auth/auth-anonymous)
