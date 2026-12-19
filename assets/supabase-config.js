/* ============================================================
   팩폭사주 — Supabase 연결 설정 (공개 키만 사용)
   · Project: pakpok-saju-qa (서울 리전) oxdsdxtmbouenwedqoxk
   · 여기의 키는 브라우저에 공개되는 publishable(anon) 키입니다.
     실제 데이터 접근은 RLS(auth.uid() = user_id)가 막습니다.
   · secret/service_role 키는 절대 이 파일에 넣지 마세요.
   ============================================================ */
window.PAKPOK_SUPABASE = {
  url: 'https://oxdsdxtmbouenwedqoxk.supabase.co',
  anonKey: 'sb_publishable_fDgRwHVzPqXFGZJOvlvApA_YFOpqV5L',
  // 레거시 anon(JWT) 키 — publishable 키가 막히는 환경의 대체용
  anonKeyLegacy: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94ZHNkeHRtYm91ZW53ZWRxb3hrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NDAxMzcsImV4cCI6MjExMTQxNjEzN30.a3kRtxX9khYoGgorUL985fY78RPc5MBc4NhREwNWNA8',
  table: 'pakpok_profiles'
};
