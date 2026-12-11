-- Aylık kapanış şablonu (Supabase SQL Editor'da, yönetici olarak çalıştırılır).
-- 1) Ay satırını gelir ve gider toplamlarıyla aç (tutarlar AdMob raporu, App Store Connect / Play Console
--    ödeme raporları ve faturalardan; TL'ye çevrim kuru notlara yazılır).
-- 2) Her gider kalemini ayrı ayrı gir; kalemlerin toplamı ana satırdaki toplamlarla birebir tutmalı.
-- 3) publish_revenue_month ile yayınla (tutmazsa hata verir). Yayınlanan ay herkese açık olur.
-- 4) Bağış gönderilince donation_transfers'a dekont ve makbuz linkiyle ekle; saha raporu gelince impact_reports'a.
-- net_profit, donation_amount (%80) ve developer_amount (%20) otomatik hesaplanır; zarar ayında bağış 0 olur.

insert into public.revenue_months (month, ad_revenue, subs_revenue, store_fees, infra_costs, taxes, other_costs, notes)
values ('2027-01-01', 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 'Kur: 1 USD = ... TL (TCMB, ay sonu)');

insert into public.revenue_cost_items (month, category, label, amount) values
  ('2027-01-01', 'store_fee', 'App Store komisyonu', 0.00),
  ('2027-01-01', 'store_fee', 'Google Play komisyonu', 0.00),
  ('2027-01-01', 'infra', 'Supabase', 0.00),
  ('2027-01-01', 'infra', 'Expo / EAS', 0.00),
  ('2027-01-01', 'infra', 'RevenueCat', 0.00),
  ('2027-01-01', 'tax', 'Vergiler', 0.00);

select public.revenue_items_match('2027-01-01');   -- true olmalı
select public.publish_revenue_month('2027-01-01');

-- Bağış gönderildikten sonra:
-- insert into public.donation_transfers (month, partner, amount, transferred_at, bank_receipt_url, donation_receipt_url, bank_ref)
-- values ('2027-01-01', '<kuruluş>', <tutar>, '2027-02-14', '<dekont linki>', '<makbuz linki>', '<iç referans>');
-- insert into public.impact_reports (transfer_id, title, body, media_urls, verified_by, published_at)
-- values ('<transfer id>', 'Saha raporu', '...', array['<video/fotoğraf linki>'], '<doğrulayan>', now());
