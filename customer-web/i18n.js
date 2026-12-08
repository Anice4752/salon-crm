(() => {
  // Explicit translations keep the original Thai text and form values intact.
  const pairs = `
รหัสผ่าน *	Password *
สมัครสมาชิก	Sign up
ปี ค.ศ.	Year (A.D.)
กรุณากรอกวันเกิดให้ครบ วัน เดือน ปี ค.ศ.	Please enter your full birthday: day, month and year (A.D.).
รหัสผ่านทั้งสองช่องไม่ตรงกัน	The two passwords do not match.
ร้านเก็บข้อมูลนี้ไว้เพื่อความปลอดภัยของคุณระหว่างรับบริการ ตามนโยบายคุ้มครองข้อมูลส่วนบุคคล	The salon keeps this information for your safety during services, under our personal data protection policy.
ข้อมูลจะถูกส่งถึงร้านเมื่อกดสมัครสมาชิก และใช้เพื่อการนัดหมายและการดูแลระหว่างรับบริการเท่านั้น	Your information is sent to the salon when you sign up and is used only for appointments and care during services.
ยินยอมให้ร้านเก็บและใช้ข้อมูลส่วนบุคคลตามนโยบาย PDPA *	I consent to the salon collecting and using my personal data under the PDPA policy. *
กำลังสมัครสมาชิก…	Signing up…
เบอร์โทรหรืออีเมล	Phone or email
08xxxxxxxx หรือ name@example.com	08xxxxxxxx or name@example.com
ลืมรหัสผ่าน? ติดต่อร้านเพื่อตั้งรหัสใหม่	Forgot your password? Contact the salon to reset it.
กำลังเข้าสู่ระบบ…	Signing in…
สมัครสมาชิกแล้ว กรุณาเข้าสู่ระบบ	You are signed up. Please sign in.
ระบบทดลอง: รายการนี้ไม่ใช่การจองหรือการชำระเงินจริง	Preview only: this is not a real booking or payment.
รายการทดลอง · ไม่ใช่ใบเสร็จหรือหลักฐานการชำระเงิน	Preview summary · not a receipt or proof of payment
ราคาในรายการนี้เป็นข้อมูลทดลอง ไม่ใช่ยอดชำระเงินจริง	These are preview prices, not a real payment.
รายการเดิมไม่มีข้อมูลราคาที่บันทึกไว้	No price was saved for this earlier item.
ไม่มีการส่งข้อมูลถึงร้านหรือเรียกเก็บเงินจริง	No information was sent to the salon and no real payment was charged.
ไม่สามารถดำเนินรายการได้ในขณะนี้ กรุณาติดต่อร้าน	This service is currently unavailable. Please contact the salon.
ผลิตภัณฑ์แนะนำ	Recommended products
ผลิตภัณฑ์สำหรับดูแลเส้นผมในทุกวัน	Products for everyday hair care
ดูสินค้าทั้งหมด →	View all products →
กรอกข้อมูลเพื่อดูการจองและคำสั่งซื้อของคุณ	Enter your details to view your bookings and orders.
บัญชีทดลองนี้ไม่ใช่บัญชีจริง กรุณาใช้รหัสผ่านสำหรับการทดลองเท่านั้น	This is a preview account. Use a password made only for testing.
บัญชีสำหรับระบบทดลอง กรุณาใช้รหัสผ่านสำหรับการทดลองเท่านั้น	This is a preview account. Use a password made only for testing.
* จำเป็นต้องกรอก	* Required
ตัวเลข 10 หลัก	10 digits
อย่างน้อย 8 ตัวอักษร	At least 8 characters
แสดงรหัสผ่าน	Show password
ซ่อนรหัสผ่าน	Hide password
เงื่อนไขและความเป็นส่วนตัวของระบบทดลอง	Preview terms and privacy
ข้อมูลที่กรอกใช้สำหรับทดลองบนเบราว์เซอร์นี้เท่านั้น และไม่ได้ส่งไปยังร้าน โปรดอย่ากรอกข้อมูลสุขภาพหรือรหัสผ่านที่ใช้จริง	Information is used only for this preview in this browser and is not sent to the salon. Do not enter health information or a real password.
ยอมรับเงื่อนไขและความเป็นส่วนตัวของระบบทดลอง *	I accept the preview terms and privacy notice *
กำลังสมัครสมาชิก…	Creating preview account…
สมัครสมาชิกทดลองสำเร็จ กรุณาเข้าสู่ระบบ	Preview account created. Please sign in.
ลืมรหัสผ่าน?	Forgot your password?
ทดลองขั้นตอนกู้บัญชีด้วยอีเมลที่ใช้สมัคร	Preview account recovery with your registration email.
ดำเนินการต่อ	Continue
นี่เป็นตัวอย่างขั้นตอนกู้บัญชี ไม่มีการส่งอีเมลหรือเปลี่ยนรหัสผ่านจริง	This is a recovery preview. No email is sent and no password is changed.
กรุณากรอกอีเมลให้ถูกต้อง	Please enter a valid email address.

แชทกับร้านทาง LINE	Chat with us on LINE
ติดต่อร้าน	Contact us
เวลาทำการ	Opening hours
จองคิวรับบริการ	Book an appointment
ดูบริการและราคา	Services and prices
ระบบทดลอง — ไม่มีการจองหรือชำระเงินจริง	Preview mode — no real bookings or payments
ร้านทำผมและความงาม MY 88 by อ.รัตน์\tMY 88 Hair & Beauty by Ajarn Rat
ดูแลความงามในแบบที่เป็นคุณ ด้วยบริการที่หลากหลายในที่เดียว\tBeauty care tailored to you, with a variety of services in one place.
ภาพบริการเป็นภาพประกอบ\tService images are illustrative.
ตัดผม ทำสี และบำรุงเส้นผม\tHaircuts, color and hair care
ออกแบบเล็บและทาสีเจล\tNail design and gel polish
ผ่อนคลายด้วยสปามือและเท้า\tRelax with hand and foot spa treatments
ดูแลผิวด้วยบริการแว็กซ์ขน\tSmooth skin with our waxing services
ดูบริการทั้งหมด\tView all services
ทางลัดบริการ\tQuick links
เลือกบริการ\tChoose services
ทำผม เล็บ สปา และอื่น ๆ →\tHair, nails, spa and more →
บัตรของขวัญ\tGift cards
เลือกแพ็กเกจให้คนพิเศษ →\tChoose a package for someone special →
ผลงานของเรา\tOur portfolio
ดูไอเดียและแรงบันดาลใจ →\tExplore ideas and inspiration →
ดูแลความงามของทุกคนในครอบครัว\tBeauty care for the whole family
MY 88 by อ.รัตน์ เป็นร้านเสริมสวยและเสริมหล่อในพิษณุโลก ให้บริการทำผม ทำเล็บ แว็กซ์ขน และสปามือเท้าสำหรับทุกวัย เราเลือกใช้ผลิตภัณฑ์เกรดพรีเมียม พร้อมให้คำปรึกษาเรื่องหนังศีรษะ เส้นผม ผิว ขน เล็บ มือ และเท้า\tMY 88 by Ajarn Rat is a family beauty salon in Phitsanulok, offering hair, nail, waxing and hand and foot spa services for all ages. We use premium products and offer consultations on hair, scalp, skin, nails, hands and feet.
เราเชี่ยวชาญด้านการทำสีผมและฟื้นฟูหนังศีรษะและเส้นผม ดูแลโดย อ.รัตน์ ผู้ก่อตั้งร้านทำผม The Looks เป็นเวลา 7 ปี ก่อนมาเป็น MY Salon & barber 88\tWe specialize in hair color and hair and scalp care. The salon is led by Ajarn Rat, founder of The Looks for seven years before MY Salon & barber 88.
อ่านเพิ่มเติม\tRead more
ภาพและรายชื่อทีมงานตัวอย่าง\tTeam names and images are examples.
ทำความรู้จักกับสไตลิสต์และแนวทางการดูแลของทีม MY88 คลิกที่รูปหรือชื่อเพื่อดูประวัติ\tMeet the MY88 stylists and learn about their approach. Select a photo or name to view a profile.
วิลล่า เวน\tVilla Vane
เอลานา ครูซ\tElana Cruz
มาร์ก โอแบร์\tMarc Aubert
สไตลิสต์อาวุโส (ตัวอย่าง)\tSenior stylist (example)
สไตลิสต์ (ตัวอย่าง)\tStylist (example)
จองมาสเตอร์ →\tBook a master stylist →
จองซีเนียร์ →\tBook a senior stylist →
จองสไตลิสต์ →\tBook a stylist →
เสียงจากลูกค้าของเรา\tWhat our clients say
5.0 จาก 5 · 88 รีวิวบน Google\t5.0 out of 5 from 88 Google reviews
รีวิวจากลูกค้าบน Google\tGoogle customer review
“บริการดีมากค่ะ สระผมมือนุ่มมาก ชอบ ๆ พี่พนักงานเป็นกันเองมากค่ะ”\t“Excellent service, a gentle hair wash and very friendly staff.”
“ทำเล็บสวยมาก อุปกรณ์สะอาด โปรแกรมดูแลหนังศีรษะดีงาม”\t“Beautiful nails, clean equipment and a wonderful scalp treatment.”
“พี่ ๆ ให้คำแนะนำเรื่องผม ความงามทุกด้านได้ดีมาก ๆ ค่า”\t“The team gives excellent advice on hair and beauty.”
สถานที่ร้าน\tOur location
ช่องทางติดต่อ\tContact details
Facebook: สอบถามร้าน\tFacebook: ask the salon
TikTok: สอบถามร้าน\tTikTok: ask the salon
ที่อยู่\tAddress
88/2-3 ถนนพระองค์ขาว ตำบลในเมือง\t88/2–3 Phra Ong Khao Road, Nai Mueang
อำเภอเมืองพิษณุโลก จังหวัดพิษณุโลก 65000\tMueang Phitsanulok, Phitsanulok 65000
ติดโรงแรมศาลาไทย\tNext to Sala Thai Hotel
ค้นหา MY88 Salon บน Google Maps ↗\tFind MY88 Salon on Google Maps ↗
เวลาทำการ\tOpening hours
จันทร์ - เสาร์\tMonday–Saturday
อาทิตย์\tSunday
ร้านทำผมและความงามในพิษณุโลก พร้อมดูแลคุณในทุกวันพิเศษ\tA hair and beauty salon in Phitsanulok, here for all your special moments.
ร้านทำผมและความงามในพิษณุโลก ดูแลคุณด้วยบริการทำผม ทำเล็บ สปามือเท้า และแวกซ์ขน\tA Phitsanulok salon offering hair, nail, hand and foot spa and waxing services.
นำทาง\tExplore
ปรัชญา\tOur story
เรื่องราวของเรา\tOur story
เมนูบริการ\tServices
บริการของเรา\tOur services
ทีมงาน\tOur team
คลังงาน\tPortfolio
คลังภาพผลงาน\tPortfolio
ติดตามเรา\tFollow us
สอบถามข้อมูล\tEnquiries
ติดต่อเรา\tContact us
LINE OA (หน้าจอจำลอง)\tLINE OA (demo)
LINE OA จำลอง\tLINE OA (demo)
ติดต่อร้านทาง LINE ↗\tContact us on LINE ↗
โทร 099-239-9535\tCall 099-239-9535
© 2026 MY88 SALON. สงวนลิขสิทธิ์ทั้งหมด\t© 2026 MY88 SALON. All rights reserved.
นโยบายความเป็นส่วนตัว\tPrivacy policy
ข้อกำหนดการใช้งาน\tTerms of use
ผู้เชี่ยวชาญด้าน\tExperts in
เส้นผม\thair care
เราออกแบบการดูแลเส้นผมแบบรายบุคคล ด้วยทีมช่างที่เข้าใจโครงหน้า สภาพผม และจังหวะชีวิตของลูกค้า เพื่อให้ทุกบริการดูเป็นธรรมชาติและดูแลต่อได้จริง\tOur stylists tailor hair care to your features, hair condition and lifestyle for a natural look that is easy to maintain.
เราเชี่ยวชาญในการทำสีผม และรักษาฟื้นฟูหนังศีรษะและเส้นผม\tWe specialize in hair color and restoring hair and scalp health.
ทีมของเราเลือกเทคนิคและผลิตภัณฑ์ตามสภาพเส้นผมจริง ทุกขั้นตอนตั้งแต่การปรึกษา การเตรียมผม ไปจนถึงการดูแลหลังรับบริการจึงถูกวางแผนอย่างละเอียด\tOur team chooses techniques and products for your hair, with careful planning from consultation and preparation to aftercare.
ความแม่นยำเป็นหัวใจ\tPrecision comes first
วิเคราะห์โครงหน้า เส้นผม และไลฟ์สไตล์ก่อนเริ่มทุกบริการ\tWe assess your features, hair and lifestyle before every service.
ผลิตภัณฑ์ระดับมืออาชีพ\tProfessional products
เลือกสูตรที่เหมาะกับสภาพผมและลดการระคายเคือง\tWe choose formulas suited to your hair and scalp.
ดูผลงานทั้งหมด →\tView all work →
ผลงานทำเล็บ\tNail work
ผลงานทำสีผม\tHair color work
เคราตินทรีตเมนต์\tKeratin treatment
สปาเกาหลี\tKorean spa
ดัดวอลลุ่ม\tVolume perm
ผลงานขนตา\tLash work
สถานที่ร้าน MY88 SALON\tMY88 SALON location
โซนต้อนรับและเคาน์เตอร์\tReception and welcome area
พื้นที่สงบ สะอาด และเป็นส่วนตัวสำหรับเริ่มต้นการปรึกษา\tA calm, clean and private space for your consultation.
โซนแต่งผมและตกแต่งสไตล์\tHair and styling area
ออกแบบแสงและระยะนั่งให้เหมาะกับงานผม งานเล็บ และการดูแลผิว\tLighting and seating designed for hair, nail and skin services.
88/2-3 ถนนพระองค์ขาว พิษณุโลก\t88/2–3 Phra Ong Khao Road, Phitsanulok
ค้นหาบน Google Maps ↗\tFind us on Google Maps ↗
`.trim();
  const servicePairs = `
เมนูบริการของเรา\tOur services
ทุกทรีตเมนต์เริ่มต้นด้วยการปรึกษาภาพรวมเพื่อความเข้าใจความต้องการและไลฟ์สไตล์ของคุณ ราคาบนหน้านี้เป็นราคาจำลอง และอาจแตกต่างจากราคาจริง\tEvery treatment begins with a consultation to understand your needs and lifestyle. Prices shown are examples and may differ from actual prices.
ขั้นตอนการจอง\tBooking steps
1 เลือกบริการ\t1 Choose services
2 เลือกวันและเวลา\t2 Choose date and time
3 ตรวจสอบข้อมูล\t3 Review details
บริการแนะนำ\tRecommended services
เริ่มต้นสำรวจบริการที่น่าสนใจสำหรับคุณ ภาพบริการเป็นภาพประกอบ\tExplore our recommended treatments. Images are illustrative.
ดูบริการทั้งหมด ↓\tView all services ↓
งานผม\tHair
ทำสีผม\tHair coloring
ปรึกษาเฉดสีและเลือกเทคนิคให้เหมาะกับสภาพเส้นผม\tDiscuss shades and techniques suited to your hair.
เริ่มต้น ฿1,500\tFrom ฿1,500
+ เลือกบริการ\t+ Select service
✓ เลือกแล้ว\t✓ Selected
ดูแลเส้นผม\tHair care
ทรีตเมนต์บำรุงผม\tHair treatment
ดูแลเส้นผมด้วยทรีตเมนต์เพื่อความนุ่มลื่น\tA nourishing treatment for softer, smoother hair.
เริ่มต้น ฿800\tFrom ฿800
งานเล็บ\tNails
ทาสีเจล\tGel polish
เลือกสีเล็บและลุคที่เหมาะกับคุณ\tChoose nail colors and a look to suit you.
เริ่มต้น ฿350\tFrom ฿350
เลือกบริการที่ใช่สำหรับคุณ\tFind the right service for you
ราคาและเวลาเป็นตัวอย่าง อาจเปลี่ยนตามสภาพเส้นผม ความยาว และรายละเอียดบริการ กรุณายืนยันกับร้าน\tPrices and durations are examples and may vary by hair condition, length and service. Please confirm with the salon.
ค้นหาบริการ\tSearch services
ค้นหา เช่น ทำสีผม ทาสีเจล หรือสปาเท้า\tSearch for hair color, gel polish or a foot spa
ล้าง\tClear
หมวดหมู่บริการ\tService categories
ทั้งหมด\tAll
สปามือและเท้า\tHand and foot spa
ขนตาและคิ้ว\tLashes and brows
แว็กซ์ขน\tWaxing
บริการทั้งหมด 13 รายการ\t13 services
สระผมและตัดผม\tWash and haircut
สระและตัดแต่งทรงผมให้เหมาะกับสไตล์ของคุณ\tA wash and haircut tailored to your style.
ราคาเริ่มต้น\tStarting at
เพิ่มลอนและวอลลุ่มให้เข้ากับลุคที่ต้องการ\tAdd curls and volume for your desired look.
ยืดผม\tHair straightening
ปรึกษาและเลือกแนวทางยืดผมให้เหมาะกับเส้นผม\tDiscuss a straightening approach suited to your hair.
ดูแลหนังศีรษะ\tScalp care
ปรึกษาสภาพหนังศีรษะและเลือกการดูแลที่เหมาะสม\tDiscuss your scalp condition and choose the right care.
ต่อเล็บ\tNail extensions
ออกแบบความยาวและทรงเล็บตามที่ต้องการ\tChoose your preferred nail length and shape.
สปาเท้า\tFoot spa
ดูแลและผ่อนคลายเท้าด้วยบริการสปา\tA relaxing spa treatment for your feet.
สปามือ\tHand spa
ดูแลมือและผิวด้วยขั้นตอนสปาอย่างอ่อนโยน\tGentle spa care for hands and skin.
ลิฟขนตา\tLash lift
ปรึกษาลุคขนตาที่เหมาะกับรูปตาของคุณ\tDiscuss a lash look suited to your eyes.
ลิฟคิ้ว\tBrow lift
จัดแต่งคิ้วให้ได้รูปตามสไตล์ที่ชอบ\tShape and style brows to suit your look.
ปรึกษาบริเวณที่ต้องการดูแลและตัวเลือกแว็กซ์\tDiscuss the areas and waxing options you prefer.
เวลาประมาณ 45–60 นาที (ตัวอย่าง)\tApprox. 45–60 minutes (example)
เวลาประมาณ 2–3 ชั่วโมง (ตัวอย่าง)\tApprox. 2–3 hours (example)
เวลาประมาณ 60 นาที (ตัวอย่าง)\tApprox. 60 minutes (example)
เวลาประมาณ 90–120 นาที (ตัวอย่าง)\tApprox. 90–120 minutes (example)
เวลาประมาณ 45 นาที (ตัวอย่าง)\tApprox. 45 minutes (example)
เวลาประมาณ 30–60 นาที (ตัวอย่าง)\tApprox. 30–60 minutes (example)
บริการที่เลือก\tSelected services
0 รายการ\t0 services
เลือกได้หลายบริการ แล้วตรวจสอบรายการก่อนจอง\tSelect multiple services and review them before booking.
ซ่อนรายการบริการ\tHide selected services
ล้างทั้งหมด\tClear all
ยังไม่ได้เลือกบริการ\tNo services selected yet
ราคารวมเริ่มต้น (ตัวอย่าง)\tStarting total (example)
จองบริการ\tBook services
ราคาเป็นตัวอย่าง กรุณาสอบถามร้านเพื่อยืนยันราคาจริง\tPrices are examples. Please confirm actual prices with the salon.
ไม่พบบริการที่ค้นหา\tNo matching services
ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่น\tTry another search or choose a different category.
แสดงบริการทั้งหมด\tShow all services
ยังไม่แน่ใจว่าจะเลือกบริการไหนดี?\tNot sure which service to choose?
พูดคุยกับทีม MY88 เพื่อปรึกษาบริการที่เหมาะกับคุณ\tTalk to the MY88 team about the right service for you.
ปรึกษาทาง LINE ↗\tAsk us on LINE ↗
ลบ\tRemove
จองคิวรับบริการ\tBook an appointment
เลือกบริการและวันเวลาที่ต้องการ แล้วติดต่อร้านเพื่อยืนยันนัดหมาย\tChoose your services and preferred date and time, then contact the salon to confirm.
แสดงตัวอย่างสรุปการนัดหมาย\tPreview your appointment summary
เลือกบริการและเวลาที่ต้องการ\tChoose services and a preferred time
กรุณาติดต่อร้านเพื่อยืนยันนัดหมาย\tPlease contact the salon to confirm your appointment.
รายละเอียดการนัดหมาย\tAppointment details
ชื่อของคุณ *\tYour name *
กรอกชื่อเต็ม\tEnter your full name
อีเมล *\tEmail *
คุณ@ตัวอย่าง.com\tyou@example.com
เลือกช่าง\tChoose a stylist
ช่างที่ว่าง\tAvailable stylist
บริการที่เลือก *\tSelected services *
← กลับไปเลือกบริการ\t← Back to services
เลือกหรือแก้ไขบริการ\tChoose or edit services
กรุณาเลือกอย่างน้อยหนึ่งบริการ\tPlease select at least one service.
วันที่ต้องการ *\tPreferred date *
จันทร์–เสาร์ 10:00–20:00 น. อาทิตย์ 13:00–20:00 น.\tMon–Sat 10:00–20:00; Sun 13:00–20:00
เวลาที่ต้องการ *\tPreferred time *
เลือกเวลา\tChoose a time
รายการที่เลือก\tYour selection
วันและเวลานี้เป็นเพียงความต้องการของคุณ กรุณาติดต่อร้านเพื่อยืนยันก่อนเข้ารับบริการ\tThis is your preferred date and time. Please contact the salon to confirm before visiting.
ตรวจสอบรายละเอียด →\tReview details →
สรุปการนัดหมาย\tAppointment summary
ตัวอย่างรายละเอียดที่คุณเลือก กรุณาติดต่อร้านเพื่อยืนยันการนัดหมายจริง\tA preview of your selected details. Contact the salon to confirm the appointment.
แพ็กเกจที่สนใจ\tPackage of interest
บริการ\tService
ช่าง\tStylist
วันที่\tDate
เวลา\tTime
ชื่อผู้จอง\tName
อีเมล\tEmail
ติดต่อร้านเพื่อยืนยัน\tContact the salon to confirm
วันและเวลานี้ยังไม่ได้รับการยืนยัน และยังไม่มีการชำระเงิน\tThe date and time are not yet confirmed and no payment has been made.
ติดต่อร้านทาง LINE\tContact the salon on LINE
แก้ไขรายละเอียด\tEdit details
ดูตัวอย่างใบเสร็จ →\tView sample receipt →
`.trim();
  const memberPairs = `
เข้าสู่ระบบ\tSign in
อีเมลหรือหมายเลขโทรศัพท์\tEmail or phone number
รหัสผ่าน\tPassword
กรอกรหัสผ่านของคุณ\tEnter your password
ยังไม่มีบัญชีใช่หรือไม่?\tDon't have an account?
ลงทะเบียนสมาชิกใหม่\tRegister as a new member
บอกเราเกี่ยวกับคุณ เพื่อให้เราดูแลคุณได้ดียิ่งขึ้น\tTell us about yourself so we can care for you better.
ข้อมูลลูกค้าจะถูกเก็บเป็นความลับและนำมาใช้เพื่อดูแลลูกค้าและสิทธิประโยชน์สำหรับลูกค้า MY88 โปรดแจ้งข้อมูลการแพ้เพื่อให้ช่างระมัดระวัง อาการแพ้อาจเปลี่ยนแปลงได้ สามารถแจ้งเพิ่มเติมภายหลัง\tYour information will be kept confidential and used to provide care and MY88 member benefits. Please tell us about allergies so our team can take care. Allergies may change; you can update us later.
* จำเป็นต้องกรอก\t* Required
ขั้นตอนการสมัคร\tRegistration steps
ข้อมูลส่วนตัว\tPersonal information
ประวัติการแพ้\tAllergy history
ความยินยอม\tConsent
ชื่อ *\tFirst name *
นามสกุล *\tLast name *
ชื่อเล่น *\tNickname *
วันเกิด *\tDate of birth *
วันที่เกิด\tDay of birth
เดือน\tMonth
เดือนเกิด\tMonth of birth
ปี ค.ศ. (ถ้ามี)\tYear (CE, if available)
ปีเกิด ค.ศ.\tBirth year (CE)
เบอร์โทรศัพท์ *\tPhone number *
ตัวเลข 10 หลัก\t10 digits
สำหรับข้อมูลติดต่อเท่านั้น ไม่ใช่การเชื่อมต่อบัญชี LINE\tFor contact purposes only; this does not connect a LINE account.
ตั้งรหัสผ่าน *\tCreate a password *
อย่างน้อย 6 ตัวอักษร\tAt least 6 characters
รู้จักร้านได้อย่างไร\tHow did you hear about us?
เลือกคำตอบ\tChoose an answer
เคยเห็นหน้าร้าน\tSaw the salon
เห็นฟีดในเฟซบุ๊ก\tSaw a Facebook post
ค้นหาในกูเกิล/เฟซบุ๊ก\tGoogle or Facebook search
มีคนแนะนำ\tA recommendation
ชื่อผู้แนะนำ (ถ้ามี)\tReferrer's name (optional)
อาชีพ\tOccupation
กำลังศึกษา\tStudent
ข้าราชการ\tGovernment employee
พนักงานบริษัท\tCompany employee
ธุรกิจส่วนตัว\tSelf-employed
อื่น ๆ\tOther
อาชีพอื่น ๆ (ระบุ)\tOther occupation (please specify)
ชื่อสถานศึกษา / ที่ทำงาน / สถานประกอบการ / อื่น ๆ\tSchool, workplace, business or other
ที่อยู่สำหรับส่งของที่ลืมหรือเอกสาร\tAddress for returning forgotten items or sending documents
แขวง / ตำบล\tSubdistrict
เขต / อำเภอ\tDistrict
จังหวัด\tProvince
ข้อมูลสุขภาพและประวัติการแพ้\tHealth information and allergy history
โปรดแจ้งเพื่อให้ช่างระมัดระวังเป็นพิเศษ\tPlease tell us so our team can take special care.
เคยแพ้สารเคมีในการยืด ดัด ฟอก ทำสีผม หรือเคราตินหรือไม่ *\tHave you ever reacted to chemicals used in straightening, perming, bleaching, coloring or keratin treatments? *
เคย\tYes
ไม่เคย\tNo
หากเคย โปรดระบุสารและอาการ\tIf yes, please specify the substance and symptoms.
เคยแพ้ผลิตภัณฑ์ดูแลเส้นผมหรือหนังศีรษะ เช่น แชมพูหรือทรีตเมนต์หรือไม่ *\tHave you ever reacted to a hair or scalp product such as shampoo or a treatment? *
หากเคย โปรดระบุผลิตภัณฑ์ ยี่ห้อ รุ่น และอาการ\tIf yes, specify the product, brand, version and symptoms.
เคยมีประวัติแพ้จากบริการใดบ้าง\tHave you had an allergic reaction to any of these services?
ต่อขนตา\tLash extensions
แวกซ์ขน\tWaxing
สปามือเท้า\tHand and foot spa
ไม่เคยแพ้\tNo previous reactions
ไม่เคยรับบริการเหล่านี้\tI have not used these services
โรคประจำตัวหรือสิ่งที่ช่างต้องระวังเป็นพิเศษ\tMedical conditions or precautions for our team
เช่น ห้ามนั่งหรือนอน ไมเกรน แพ้กลิ่น SLE ไทรอยด์เป็นพิษ หรือกำลังรักษาผมร่วงด้วยการกินยาหรือฉีดยา\tFor example, restrictions on sitting or lying down, migraine, sensitivity to scents, SLE, hyperthyroidism, or medication or injections for hair loss.
ตรวจสอบข้อมูลและความยินยอม\tReview information and consent
การถ่ายภาพและความยินยอม\tPhotography and consent
ทางร้านขออนุญาตถ่ายรูปเก็บผลงาน และขอให้เลือกการเผยแพร่รูปหรือวิดีโอ *\tWe request permission to photograph our work. Please choose your preference for sharing photos or videos. *
ลงแบบเห็นหน้าได้ แต่ส่งให้ตรวจสอบก่อน\tYou may show my face, but send it to me for review first.
ลงได้แบบไม่เห็นหน้าว่าเป็นใคร\tYou may post it if I cannot be identified.
ไม่อนุญาตให้ลงรูปในสื่อโซเชียล\tDo not post my photos on social media.
โปรดอ่านก่อนสมัครสมาชิก\tPlease read before registering
ข้อมูลที่ให้จะใช้เพื่อดูแลลูกค้าและระมัดระวังการแพ้ อาการแพ้อาจเปลี่ยนแปลงได้ โปรดแจ้งทางร้านเมื่อมีข้อมูลเพิ่มเติม และโปรดเลือกความยินยอมในการเผยแพร่รูปหรือวิดีโอข้างต้น\tYour information will be used to provide care and take allergy precautions. Allergies may change; please update the salon when needed and select your photo or video sharing preference above.
ข้าพเจ้าได้อ่านและยินยอมให้ใช้ข้อมูลตามรายละเอียดข้างต้น *\tI have read and consent to the use of my information as described above. *
ย้อนกลับ\tBack
ถัดไป\tNext
ยืนยันสมัครสมาชิก\tConfirm registration
มีบัญชีสมาชิกอยู่แล้วใช่หรือไม่?\tAlready a member?
เข้าสู่ระบบสมาชิกเดิม\tSign in
ชื่อ - นามสกุล\tFull name
ชื่อเล่น\tNickname
อีเมลหรือหมายเลขโทรศัพท์ที่เข้าสู่ระบบ\tSign-in email or phone number
หมายเลขโทรศัพท์\tPhone number
วันเดือนปีเกิด\tDate of birth
จองบริการ →\tBook a service →
สวัสดี ยินดีต้อนรับกลับ\tHello, welcome back
ดูข้อมูลสมาชิกและเริ่มต้นวางแผนการเข้ารับบริการ\tView your member details and plan your next visit.
นัดหมายล่าสุด\tRecent appointments
ยังไม่มีนัดหมายในเซสชันนี้\tNo appointments in this session
เลือกบริการ →\tChoose services →
คะแนนสะสม\tRewards points
ยังไม่มีข้อมูลคะแนนสะสม\tNo rewards information yet
ดูบริการ →\tView services →
คูปองของฉัน\tMy coupons
ยังไม่มีคูปองในขณะนี้\tNo coupons at the moment
ดูบัตรของขวัญ →\tView gift cards →
แพ็กเกจแนะนำ\tRecommended packages
ตัวอย่างแพ็กเกจแนะนำ สอบถามรายละเอียดปัจจุบันได้ที่ร้าน\tExample packages. Contact the salon for current details.
ราคา\tPrice
ดูแพ็กเกจ\tView package
`.trim();
  const otherPairs = `
เลือกของขวัญให้คนพิเศษ\tChoose a gift for someone special
← กลับหน้าบัตรของขวัญ\t← Back to gift cards
เลือกหนึ่งแพ็กเกจที่ชอบ แล้วตรวจสอบรายละเอียดก่อนติดต่อร้าน\tChoose a package and review the details before contacting the salon.
รายละเอียดและราคาเป็นตัวอย่างจำลอง กรุณาติดต่อร้านเพื่อยืนยันก่อนซื้อ\tDetails and prices are examples. Contact the salon to confirm before purchasing.
แพ็กเกจของขวัญ\tGift packages
เลือกได้ 1 แพ็กเกจ\tChoose one package
เลือกแพ็กเกจบัตรของขวัญ\tChoose a gift card package
สไลด์และออกแบบซิลลูเอต\tSignature cut and silhouette design
เหมาะกับผู้ที่อยากเปลี่ยนลุค ใช้เวลาประมาณ 60–90 นาที (ตัวอย่าง)\tFor a new look. Approximately 60–90 minutes (example).
ปรึกษาทรงผม\tHair consultation
สระและตัดแต่งทรง\tWash and haircut
จัดแต่งทรงหลังบริการ\tFinishing and styling
เลือกแพ็กเกจ\tChoose package
แนะนำ\tRecommended
ดัดผมสถาปัตยกรรมและออกแบบทรง\tSculpted perm and styling
ดัดผมสถาปัตยกรรม & ออกแบบทรง\tSculpted perm and styling
เหมาะกับผู้ที่ชอบผมมีวอลลุ่ม ใช้เวลาประมาณ 2–3 ชั่วโมง (ตัวอย่าง)\tFor added volume. Approximately 2–3 hours (example).
ปรึกษาสภาพเส้นผม\tHair consultation
ออกแบบและดัดลอน\tCurl design and perm
แนะนำการดูแลหลังบริการ\tAftercare advice
ฟื้นฟูเส้นผมและดูแลหนังศีรษะ\tHair restoration and scalp care
เหมาะกับผู้ที่อยากผ่อนคลายและดูแลผม ใช้เวลาประมาณ 90 นาที (ตัวอย่าง)\tFor relaxation and hair care. Approximately 90 minutes (example).
ปรึกษาสภาพผมและหนังศีรษะ\tHair and scalp consultation
ทรีตเมนต์บำรุงเส้นผม\tNourishing hair treatment
สรุปแพ็กเกจ\tPackage summary
ยังไม่ได้เลือกแพ็กเกจ\tNo package selected yet
เลือกแพ็กเกจเพื่อดูรายละเอียดที่นี่\tChoose a package to see details here.
ราคาแพ็กเกจตัวอย่าง\tExample package price
ติดต่อร้านเพื่อซื้อ →\tContact the salon to purchase →
กรุณาแจ้งชื่อแพ็กเกจและยืนยันราคาและเงื่อนไขกับร้าน ไม่มีการชำระเงินผ่านหน้านี้\tTell the salon your chosen package and confirm the price and terms. No payment is made on this page.
แพ็กเกจที่เลือก\tSelected package
ดูสรุป →\tView summary →
มอบประสบการณ์ดูแลเส้นผม เล็บ และความงามให้คนพิเศษ เลือกแพ็กเกจที่เหมาะแล้วให้ผู้รับจองวันเวลาที่สะดวกได้เอง\tGive someone special a hair, nail or beauty experience. Choose a package and let them book a convenient time.
ซื้อบัตรของขวัญ\tBuy a gift card
ดูแพ็กเกจทั้งหมด →\tView all packages →
โปรโมชั่นนักเรียนลด 50%\tStudent promotion: 50% off
ตัวอย่างแพ็กเกจและราคา กรุณาสอบถามร้านเพื่อยืนยันรายละเอียดปัจจุบัน\tExample packages and prices. Contact the salon to confirm current details.
ตัดแต่งทรงผมที่เน้นโครงสร้างสไลด์อย่างละเอียด เพื่อให้เข้ากับรูปหน้าและดูแลทรงเองได้ง่าย\tA carefully tailored cut designed for your features and easy styling.
ออกแบบลอนผมและดัดเชิงสถาปัตยกรรม เพิ่มมิติและความพริ้วไหวให้เส้นผม\tCustom curl design and perming for dimension and movement.
ทรีตเมนต์บำรุงเส้นผมพร้อมดูแลหนังศีรษะ\tA nourishing hair treatment with scalp care.
การใช้บริการ GIFT VOUCHER\tHow to use a gift voucher
เลือกซื้อแพ็กเกจ\tChoose a package
เลือกแพ็กเกจที่สนใจและติดต่อร้านเพื่อสอบถามรายละเอียด\tChoose a package and contact the salon for details.
รับการแจ้งยืนยัน\tReceive confirmation
ติดต่อร้านเพื่อยืนยันราคาและรายละเอียดของบัตรของขวัญ\tContact the salon to confirm the gift card price and details.
เข้าใช้บริการ\tEnjoy your service
นัดหมายกับร้านและแจ้งรายละเอียดบัตรก่อนเข้ารับบริการ\tBook with the salon and provide the card details before your visit.
พร้อมมอบของขวัญที่ไม่เหมือนใคร?\tReady to give a special gift?
ภาพและรายละเอียดเป็นตัวอย่างจำลอง โดยใช้ภาพประกอบซ้ำในบางรายการ\tImages and details are examples; some images are reused.
ดูบริการทั้งหมด →\tView all services →
เลือกหมวดหมู่ผลงาน\tChoose a portfolio category
งานขนตา\tLashes
แสดงผลงานตัวอย่างทั้งหมด 6 รายการ\tShowing all 6 examples
สีผมโทนธรรมชาติ\tNatural hair color
ไอเดียสีผมที่ดูนุ่มนวลและเข้ากับลุคประจำวัน\tSoft hair color ideas for an everyday look.
เล็บสไตล์มินิมอล\tMinimalist nails
ไอเดียแต่งเล็บเรียบง่ายสำหรับทุกโอกาส\tSimple nail ideas for every occasion.
ขนตาลุคธรรมชาติ\tNatural lashes
ไอเดียเพิ่มความโดดเด่นให้ดวงตาอย่างนุ่มนวล\tA subtle way to highlight your eyes.
จัดแต่งทรงผม\tHair styling
แรงบันดาลใจสำหรับการเลือกทรงที่เป็นตัวคุณ\tInspiration for a style that feels like you.
สีเล็บสำหรับวันพิเศษ\tNail colors for special days
ไอเดียเลือกสีและสไตล์ที่เหมาะกับคุณ\tChoose a color and style that suits you.
ดูแลขนตา\tLash care
ปรึกษาลุคขนตาที่เหมาะกับสไตล์ของคุณ\tDiscuss a lash look suited to your style.
อยากปรึกษาลุคที่เหมาะกับคุณ?\tWant advice on your look?
พูดคุยกับทีม MY88 เพื่อเลือกบริการที่ตอบโจทย์\tTalk to our team about the right service for you.
จองปรึกษา →\tBook a consultation →
ตัวอย่างผลิตภัณฑ์สำหรับการดูแลเส้นผม สอบถามสินค้าและราคาปัจจุบันได้ที่ร้าน\tExample hair-care products. Contact the salon for current availability and prices.
ผลิตภัณฑ์ดูแลผม\tHair-care products
ผลิตภัณฑ์บำรุงผม\tHair care
เครื่องมือจัดแต่งทรง\tStyling tools
เครื่องมือจัดแต่งทรงผม\tHair-styling tools
อุปกรณ์เสริม\tAccessories
อุปกรณ์เสริมความงาม\tBeauty accessories
เซรั่มฟื้นฟูโครงสร้างเคราติน\tKeratin repair serum
เซรั่มเข้มข้นฟื้นฟูโครงสร้างเส้นผมชั้นลึก ซ่อมแซมผมเสียจากสารเคมี และลดการแตกหัก\tA concentrated serum for chemically damaged hair, designed to reduce breakage.
สอบถามสินค้า ↗\tEnquire about this product ↗
แชมพูสูตรถ่านแร่ดีท็อกซ์\tCharcoal detox shampoo
แชมพูทำความสะอาดล้ำลึกด้วยถ่านแร่ธรรมชาติ ช่วยลดความมันและสิ่งสกปรกบนหนังศีรษะ\tA deep-cleansing shampoo with natural charcoal to remove oil and impurities.
ครีมนวดบำรุงลึกสูตรพฤกษา\tBotanical deep conditioner
ครีมบำรุงล้ำลึกจากสารสกัดพฤกษา ฟื้นฟูสภาพเส้นผมให้นุ่มลื่น มีน้ำหนัก ไม่พันกัน\tA botanical conditioner for softer, smoother, more manageable hair.
หวีแปรงสลักไม้จันทน์ธรรมชาติ\tNatural sandalwood brush
หวีแปรงสลักมือจากไม้จันทน์ธรรมชาติ ลดการเกิดไฟฟ้าสถิต ช่วยถนอมหนังศีรษะ\tA hand-carved sandalwood brush designed to reduce static and be gentle on the scalp.
เครื่องม้วนผมความร้อนเซรามิกดำ\tBlack ceramic curling iron
แกนม้วนเคลือบเซรามิกดำปล่อยประจุลบ ช่วยกระจายความร้อนสม่ำเสมอและถนอมเส้นผม\tA black ceramic barrel distributes heat evenly for gentler styling.
มาส์กโคลนฟื้นคืนชีพรากผม\tHair root revitalizing mud mask
โคลนพอกผมสูตรเข้มข้นสำหรับบำรุงรากผมและหนังศีรษะ ช่วยกระตุ้นการเกิดใหม่\tA concentrated mud mask for hair roots and scalp care.
สเปรย์เซตทรงเพิ่มวอลลุ่ม\tVolumizing styling spray
สเปรย์สูตรบางเบา ยกโคนเส้นผมให้ดูหนามีวอลลุ่มอย่างเป็นธรรมชาติ\tA lightweight spray that lifts roots for natural-looking volume.
น้ำมันออร์แกนิกบำรุงปลายเส้นผม\tOrganic hair oil
ออยล์บำรุงสกัดจากพืชออร์แกนิก เพิ่มความเงางามและปกป้องผมจากความร้อน\tPlant-based organic oil for shine and heat protection.
`.trim();
  const extraPairs = `
ตัวอย่างหน้าจอแชทและเมนูสำหรับเข้าสู่เว็บไซต์ MY88 Salon\tA demo chat and menu for visiting the MY88 Salon website.
ตัวอย่างแชท LINE OA\tLINE OA chat demo
Official Account · หน้าจอจำลอง\tOfficial Account · demo
สวัสดีค่ะ ยินดีต้อนรับสู่ MY88 Salon\tHello and welcome to MY88 Salon.
สมัครสมาชิกใหม่หรือเข้าสู่ระบบเพื่อดูแลทุกการนัดหมายของคุณได้ที่เมนูด้านล่างค่ะ ✨\tRegister or sign in using the menu below to manage your appointments. ✨
ยินดีต้อนรับสู่ครอบครัว MY88\tWelcome to the MY88 family
สมัครสมาชิก\tRegister
ดูบริการของเรา →\tView our services →
ข้อความ\tMessage
สไตลิสต์\tStylist
สไตลิสต์อาวุโส\tSenior stylist
ภาพ ชื่อ และประวัตินี้เป็นข้อมูลตัวอย่างสำหรับหน้าทีมงาน\tThis photo, name and profile are examples for the team page.
เกี่ยวกับช่าง\tAbout the stylist
ประวัติการทำงาน (ตัวอย่าง)\tExperience (example)
มีประสบการณ์ให้คำปรึกษาและดูแลลูกค้าในร้านซาลอน โดยเริ่มจากการประเมินความต้องการ วางแผนบริการ และแนะนำการดูแลต่อที่บ้าน\tSalon consultation and client care experience, from assessing needs and planning services to advising on home care.
ความถนัดและบริการ\tSpecialties and services
การทำสีและการดูแลเส้นผม\tHair color and hair care
ปรึกษาและออกแบบสีผม\tHair color consultation and design
แนะนำการดูแลผมทำสี\tColor-treated hair care advice
ปรึกษาความต้องการก่อนเริ่มบริการ\tConsultation before treatment
จองปรึกษาช่าง →\tBook a consultation →
← กลับไปดูทีมงาน\t← Back to the team
การตัดผมและดูแลหนังศีรษะ\tHaircuts and scalp care
ตัดแต่งทรงผม\tHaircuts and styling
ปรึกษาการดูแลเส้นผมและหนังศีรษะ\tHair and scalp care consultation
การออกแบบทรงผมและการตัดแต่ง\tHair design and cutting
ออกแบบทรงและตัดแต่งผม\tHair design and cutting
ให้คำแนะนำการจัดแต่งทรงและการดูแลเส้นผม\tStyling and hair-care advice
ให้คำปรึกษาเรื่องรูปทรงและสภาพเส้นผมก่อนออกแบบทรงที่ดูแลได้ในชีวิตประจำวัน\tConsultation on hair shape and condition to create a manageable everyday style.
ให้คำปรึกษาเกี่ยวกับโทนสีและการดูแลสภาพเส้นผม เพื่อเลือกแนวทางที่เหมาะกับแต่ละคน\tPersonal advice on hair color and hair care.
ให้ความสำคัญกับความต้องการและการดูแลเส้นผมของลูกค้า พร้อมปรึกษาแนวทางการดูแลหลังรับบริการ\tClient-focused hair care and advice for maintaining your look after your visit.
มกราคม\tJanuary
กุมภาพันธ์\tFebruary
มีนาคม\tMarch
เมษายน\tApril
พฤษภาคม\tMay
มิถุนายน\tJune
กรกฎาคม\tJuly
สิงหาคม\tAugust
กันยายน\tSeptember
ตุลาคม\tOctober
พฤศจิกายน\tNovember
ธันวาคม\tDecember
กรุณากรอกหรือเลือกข้อมูลในส่วนนี้\tPlease complete this field.
กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 10 หลัก\tPlease enter a 10-digit phone number.
กรุณาตรวจสอบวันเดือนปีเกิดให้ถูกต้อง\tPlease check your date of birth.
กรุณากรอกตัวเลขให้อยู่ในช่วงที่กำหนด\tPlease enter a number within the allowed range.
กรุณาตรวจสอบข้อมูลในช่องนี้\tPlease check this field.
ตรวจสอบข้อมูลสำคัญ\tReview important information
`.trim();
  const remainingPairs = `
ตัวอย่างนัดหมาย รอการยืนยันจากร้าน\tExample appointment awaiting salon confirmation
ดูรายละเอียด →\tView details →
ยังไม่ได้เลือก\tNot selected
MY88 Salon - ลงทะเบียนสมาชิก\tMY88 Salon - Register
MY88 Salon - LINE OA จำลอง\tMY88 Salon - LINE OA demo
เลือกแพ็กเกจของขวัญ | MY88 Salon\tChoose a gift package | MY88 Salon
ผลงานของเรา | MY88 Salon\tOur portfolio | MY88 Salon
วิลล่า เวน | MY88 Salon\tVilla Vane | MY88 Salon
เอลานา ครูซ | MY88 Salon\tElana Cruz | MY88 Salon
มาร์ก โอแบร์ | MY88 Salon\tMarc Aubert | MY88 Salon
ภาพตัวอย่าง วิลล่า เวน\tExample photo of Villa Vane
ภาพตัวอย่าง เอลานา ครูซ\tExample photo of Elana Cruz
ภาพตัวอย่าง มาร์ก โอแบร์\tExample photo of Marc Aubert
เปิดการค้นหา\tOpen search
ปิดการค้นหา\tClose search
ค้นหาในเว็บไซต์\tSearch the website
ค้นหาบริการ สินค้า หรือหน้าเว็บ\tSearch services, products or pages
คำค้นยอดนิยม\tPopular searches
จองคิว\tBook an appointment
ไม่พบผลการค้นหา ลองใช้คำอื่นอีกครั้ง\tNo results found. Try another search.
แพ็กเกจ\tPackages
หน้าเว็บไซต์\tWebsite pages
หน้าแรก\tHome
เกี่ยวกับเรา\tAbout us
ร้านค้า\tProducts
MY88 Salon และข้อมูลติดต่อ\tMY88 Salon and contact details
เรื่องราวและผลงานของร้าน\tOur story and portfolio
ผลงานตัวอย่างทำผม ทำเล็บ และขนตา\tExample hair, nail and lash work
ทำผม ทำสี สปา และดูแลหนังศีรษะ\tHaircuts, color, spa and scalp care
เลือกบริการ ช่าง และเวลาที่ต้องการ\tChoose services, a stylist and your preferred time
เปรียบเทียบและเลือกแพ็กเกจของขวัญ\tCompare and choose gift packages
ดูแพ็กเกจของ MY88\tExplore MY88 packages
ผลิตภัณฑ์ดูแลเส้นผมและอุปกรณ์\tHair-care products and accessories
เข้าสู่บัญชีสมาชิก\tSign in to your member account
หน้าจอแชทและเมนู MY88\tMY88 chat and menu demo
ทำความรู้จักช่างของเรา\tMeet our stylists
ชื่อ\tName
วันเกิด\tDate of birth
เบอร์โทรศัพท์\tPhone number
ประวัติแพ้สารเคมี\tChemical allergy history
ประวัติแพ้ผลิตภัณฑ์\tProduct allergy history
ปรึกษาทรงผม สระ ตัดแต่ง และจัดแต่งทรง\tHair consultation, wash, cut and styling
ปรึกษาสภาพผม ออกแบบลอน และแนะนำการดูแล\tHair consultation, curl design and aftercare advice
ปรึกษาสภาพผม ดูแลหนังศีรษะ และทรีตเมนต์\tHair consultation, scalp care and treatment
ร้านค้าออนไลน์\tProducts
ผู้เชี่ยวชาญ MY88 Salon\tMY88 Salon professional
ช่างผมกำลังออกแบบทรงผม\tStylist designing a hairstyle
บริเวณต้อนรับของร้าน\tSalon reception
พื้นที่บริการภายในร้าน\tSalon treatment area
สลักและออกแบบซิลลูเอต\tSignature cut and silhouette design
บัตรของขวัญบริการสระ นวดศีรษะแบบผ่อนคลายลึก และการตัดแต่งแกะสลักผมเฉพาะสรีระบุคคลโดยช่างระดับอาวุโส\tA gift card for a wash, relaxing scalp massage and personalized haircut by a senior stylist.
ย้อมสีสถาปัตยกรรม & ออกแบบทรง\tSignature hair color and styling
บริการทำสีผมโมโนโครมระดับสูง คอนทราสต์ลุ่มลึก พร้อมทรีตเมนต์ป้องกันโครงสร้างเส้นผมจากสารเคมี\tMonochrome hair coloring with a protective treatment.
แพ็กเกจฟื้นฟูโครงสร้าง & สปาลึก\tRestorative treatment and deep spa package
ศาสตร์แห่งการดูแลจากธรรมชาติ ผสานเคราตินแบบปิ้ง ฟื้นฟูความแข็งแรงของเส้นใยตั้งแต่รากผมจรดปลายในบรรยากาศผ่อนคลายสูงสุด\tA relaxing treatment combining natural care and keratin to nourish hair from root to tip.
สถาปัตยกรรมและการออกแบบเส้นผมเชิงโครงสร้าง ความแม่นยำทุกองศาเพื่อสอดรับกับสรีระและโครงหน้าของคุณอย่างสมบูรณ์แบบ\tThoughtful hair design tailored to your features.
วิลล่า เวน (ตัวอย่าง)\tVilla Vane (example)
เอลานา ครูซ (ตัวอย่าง)\tElana Cruz (example)
มาร์ก โอแบร์ (ตัวอย่าง)\tMarc Aubert (example)
บริการ: ยังไม่ได้เลือก\tServices: none selected
ช่าง: ช่างที่ว่าง\tStylist: available stylist
วันและเวลา: ยังไม่ได้เลือก\tDate and time: not selected
ภาพประกอบบริการทำผม\tIllustrative image: hair service
ภาพประกอบบริการทำเล็บ\tIllustrative image: nail service
ภาพประกอบบริการสปา\tIllustrative image: spa service
ผลิตภัณฑ์ดูแลเส้นผม Scalp Advanced\tScalp Advanced hair-care products
ดูประวัติ วิลล่า เวน\tView Villa Vane's profile
ดูประวัติ เอลานา ครูซ\tView Elana Cruz's profile
ดูประวัติ มาร์ก โอแบร์\tView Marc Aubert's profile
รีวิวลูกค้า\tCustomer reviews
รีวิวจากลูกค้า\tCustomer reviews
5 จาก 5 ดาว\t5 out of 5 stars
หน้าร้าน MY88 Salon\tMY88 Salon storefront
โทรหาร้าน\tCall the salon
ตัวอย่างงานผมโทนธรรมชาติ\tExample of natural hair color
HAIR · งานผม\tHAIR
ตัวอย่างงานเล็บโทนเรียบ\tExample of minimal nail art
NAILS · งานเล็บ\tNAILS
ตัวอย่างงานขนตาลุคธรรมชาติ\tExample of natural lashes
LASH · งานขนตา\tLASH
ภาพประกอบไอเดียจัดแต่งทรงผม\tIllustrative hairstyle
ภาพประกอบไอเดียสีเล็บ\tIllustrative nail colors
ภาพประกอบไอเดียดูแลขนตา\tIllustrative lash care
ตัวอย่างใบเสร็จรับเงิน\tSample receipt
เอกสารตัวอย่างสำหรับแสดงรูปแบบใบเสร็จ ไม่ใช่หลักฐานการชำระเงินจริง\tThis sample illustrates the receipt format and is not proof of payment.
● ชำระเงินสำเร็จ\t● Payment successful
วันที่ออกใบเสร็จ 2 พ.ค. 2569 - 14:32 น.\tIssued 2 May 2026 - 14:32
พิมพ์ตัวอย่าง\tPrint sample
บันทึกเป็น PDF\tSave as PDF
เอกสารตัวอย่าง · ไม่ใช่หลักฐานการชำระเงินจริง\tSample document · not proof of payment
88/2-3 ถนนพระองค์ขาว ตำบลในเมือง อำเภอเมืองพิษณุโลก จังหวัดพิษณุโลก 65000\t88/2–3 Phra Ong Khao Road, Nai Mueang, Mueang Phitsanulok, Phitsanulok 65000
ใบเสร็จรับเงิน / หลักฐานการชำระเงิน\tReceipt / proof of payment
วันที่ชำระเงิน\tPayment date
2 พฤษภาคม 2569 - 14:32 น.\t2 May 2026 - 14:32
วิธีการชำระเงิน\tPayment method
บัตรเครดิต Visa **** 8824\tVisa credit card **** 8824
รหัสการจอง\tBooking reference
พิมชนก วัฒนกุล\tPimchanok Wattanakul
18 พฤษภาคม 2569 - 09:00 น.\t18 May 2026 - 09:00
คุณอารยา · Senior Stylist\tAraya · Senior Stylist
รายละเอียดบริการ\tService details
จำนวน\tQuantity
ยอดเงิน\tAmount
ค่ามัดจำบริการตัดผมดีไซน์ & สปาแฮร์\tDeposit for a designer haircut and hair spa
ชำระล่วงหน้าสำหรับการนัดหมายวันที่ 18 พ.ค. 2569\tAdvance payment for the appointment on 18 May 2026
ค่าธรรมเนียมการชำระเงินออนไลน์\tOnline payment fee
ยกเว้นค่าธรรมเนียม\tFee waived
ยอดรวมก่อนภาษี\tSubtotal before tax
ภาษีมูลค่าเพิ่ม 7%\tVAT 7%
ยอดรับชำระ\tAmount paid
ชำระเต็มจำนวน\tPaid in full
ได้รับชำระเรียบร้อยแล้ว\tPayment received
เอกสารนี้ใช้เพื่อแสดงตัวอย่างรูปแบบใบเสร็จเท่านั้น\tThis document is only an example of a receipt.
← กลับหน้าแรกการจอง\t← Back to booking
เอกสารนี้สร้างโดยระบบอัตโนมัติ ไม่จำเป็นต้องมีลายเซ็น\tThis document was generated automatically and does not require a signature.
`.trim();
  const auditPairs = `
เข้าสู่ระบบตัวอย่าง	Demo sign-in
หน้านี้เป็นการจำลอง ไม่มีการตรวจสอบรหัสผ่านหรือสร้างบัญชีจริง โปรดอย่าใช้ข้อมูลส่วนตัวหรือรหัสผ่านจริง	This is a demonstration. Passwords are not checked and no real account is created. Do not use personal information or a real password.
เข้าสู่หน้าบัญชีตัวอย่างด้วยข้อมูลสมมติในเบราว์เซอร์นี้เท่านั้น	Open a sample account using fictional information in this browser only.
เปิดบัญชีตัวอย่าง	Open demo account
แบบฟอร์มจำลองสำหรับทดลองใช้งาน โปรดใช้ข้อมูลสมมติเท่านั้น	This form is a demonstration. Please use fictional information only.
ระบบสมาชิกนี้เป็นเพียงตัวอย่าง ข้อมูลที่กรอกบางส่วนเก็บชั่วคราวในเบราว์เซอร์ ไม่ได้สร้างบัญชีจริง โปรดใช้ข้อมูลสมมติและอย่ากรอกรหัสผ่านหรือข้อมูลสุขภาพจริง	This is a demonstration. Some sample data is stored temporarily in your browser; no real account is created. Do not enter real passwords or health information.
ข้อมูลสุขภาพ (ปิดรับในระบบตัวอย่าง)	Health information (disabled in this demo)
เพื่อความเป็นส่วนตัว ส่วนนี้ปิดรับข้อมูล โปรดแจ้งร้านโดยตรงเมื่อเข้ารับบริการจริง	For privacy, this section is disabled. Discuss relevant information directly with the salon at your actual appointment.
ระบบตัวอย่างไม่รับหรือจัดเก็บรหัสผ่าน	This demo does not accept or store passwords.
ปิดรับรหัสผ่านในระบบตัวอย่าง	Passwords are disabled in this demo
บันทึกข้อมูลตัวอย่าง	Save sample information
ส่วนนี้จำลองหน้าจอเท่านั้น ไม่ใช่การให้ความยินยอมจริงหรือการสมัครสมาชิกกับร้าน	This screen is a demonstration, not actual consent or registration with the salon.
รับทราบว่านี่เป็นระบบตัวอย่างและจะใช้ข้อมูลสมมติ *	I understand this is a demonstration and will use fictional information. *
บัญชีตัวอย่างในเบราว์เซอร์นี้เท่านั้น ไม่ใช่บัญชีสมาชิกจริง และไม่มีการยืนยันตัวตน	This is a sample account in this browser only, not a real membership or authenticated account.
เวลาที่เลือกเป็นเพียงคำขอ ไม่ใช่เวลาว่างที่ยืนยันแล้ว	Your preferred time is a request, not confirmed availability.
กรุณาเลือกบริการเพื่อดูระยะเวลาโดยประมาณ	Select services to see an estimated duration.
ไม่มีการชำระเงินจริง	No real payment was made
ตัวอย่างเอกสาร · ไม่มีการชำระเงิน	Sample document · no payment made
* ข้อมูลที่จำเป็นสำหรับการติดต่อกลับ	* Required contact details
ยังไม่มีรายละเอียดการจอง	No booking details yet
เลือกบริการและวันเวลาที่ต้องการเพื่อเริ่มต้น จากนั้นติดต่อร้านเพื่อยืนยัน	Choose your services and preferred date and time, then contact the salon to confirm.
ชื่อเล่น (ถ้ามี)	Nickname (optional)
วันเกิด (ถ้าต้องการระบุ)	Date of birth (optional)
LINE ID (ถ้ามี)	LINE ID (optional)
รหัสผ่าน	Password
สินค้าและผลิตภัณฑ์	Products
`.trim();
  const productionPairs = `
เข้าสู่ระบบ	Sign in
สมัครสมาชิก	Register
บัญชีสมาชิก	Member account
รายละเอียดการชำระเงิน	Payment details
ขณะนี้ยังไม่สามารถเข้าสู่ระบบสมาชิกผ่านเว็บไซต์ได้ หากต้องการความช่วยเหลือ กรุณาติดต่อร้าน	Online sign-in is currently unavailable. Please contact the salon for assistance.
ขณะนี้ยังไม่สามารถสมัครสมาชิกผ่านเว็บไซต์ได้ กรุณาติดต่อร้านเพื่อสอบถามรายละเอียด	Online registration is currently unavailable. Please contact the salon for details.
ขณะนี้ยังไม่สามารถเรียกดูข้อมูลสมาชิกและประวัติการใช้บริการผ่านเว็บไซต์ได้ กรุณาติดต่อร้านเพื่อสอบถามข้อมูล	Member details and service history are currently unavailable online. Please contact the salon for assistance.
ขณะนี้ยังไม่สามารถเรียกดูใบเสร็จผ่านเว็บไซต์ได้ กรุณาติดต่อร้านเพื่อสอบถามรายละเอียด	Receipts are currently unavailable online. Please contact the salon for details.
สอบถามผลิตภัณฑ์ ราคา และสินค้าที่มีจำหน่ายได้โดยตรงกับทางร้าน	Contact the salon about products, prices and availability.
สอบถามผลิตภัณฑ์	Ask about products
ของขวัญสำหรับคนพิเศษ	A gift for someone special
สอบถามรายละเอียดบัตรของขวัญ ราคา และเงื่อนไขการใช้บริการได้โดยตรงกับทางร้าน	Contact the salon for gift voucher options, prices and terms.
สอบถามบัตรของขวัญ	Ask about gift vouchers
สอบถามบัตรของขวัญ	Ask about gift vouchers
ติดต่อร้านเพื่อสอบถามตัวเลือก ราคา และเงื่อนไขที่เหมาะกับโอกาสของคุณ	Contact the salon for options, prices and terms for your occasion.
ผลงานของเรา	Our work
ติดต่อร้านเพื่อสอบถามผลงานและปรึกษาลุคที่เหมาะกับคุณ	Contact the salon to see our work and discuss your look.
สอบถามผลงาน	Ask about our work
พูดคุยกับ MY88 SALON	Contact MY88 SALON
สอบถามบริการ ราคา และวันเวลาที่สะดวกกับทางร้านผ่าน LINE	Contact the salon on LINE about services, prices and your preferred appointment time.
เปิด LINE	Open LINE
ปรึกษาทีมงาน	Speak with our team
ติดต่อร้านเพื่อสอบถามทีมช่างและบริการที่เหมาะกับคุณ	Contact the salon to ask about our team and services.
สอบถามทีมงาน	Ask about our team
ติดต่อร้านทาง LINE	Contact us on LINE
ดูบริการ	Explore services
ราคาและระยะเวลา	Price and duration
สอบถามร้าน	Contact the salon
สอบถามราคา	Ask about pricing
กรุณาสอบถามราคาและระยะเวลาบริการกับร้าน	Please contact the salon for pricing and service duration.
สอบถามราคาและระยะเวลากับร้าน	Contact the salon for pricing and service duration.
ไม่ระบุช่าง	No stylist preference
ความต้องการช่าง	Stylist preference
ตรวจสอบรายละเอียดก่อนติดต่อร้านเพื่อยืนยันการนัดหมาย	Review your details before contacting the salon to confirm your appointment.
ตรวจสอบรายละเอียดก่อนติดต่อร้าน	Review your details before contacting the salon.
เลือกบริการที่สนใจ แล้วปรึกษาร้านเพื่อยืนยันรายละเอียด ราคา และวันเวลาที่สะดวก	Choose your services, then contact the salon to confirm details, pricing and your preferred time.
ราคาและระยะเวลาขึ้นอยู่กับรายละเอียดบริการ กรุณาสอบถามร้านก่อนนัดหมาย	Pricing and duration depend on the service. Please ask the salon before your appointment.
กรุณาติดต่อร้านเพื่อยืนยันราคาและระยะเวลา	Please contact the salon to confirm pricing and duration.
การดูแลที่เริ่มจากการพูดคุย	Care starts with a conversation
สอบถามรายละเอียดกับร้าน →	Ask the salon for details →
ดูแลความงาม	Beauty care
ในแบบที่เป็นคุณ	Made for you
MY 88 by อ.รัตน์ เป็นร้านทำผมและความงามในพิษณุโลก ให้บริการทำผม ทำเล็บ แว็กซ์ขน และสปามือเท้า	MY 88 by Ajarn Rat is a hair and beauty salon in Phitsanulok offering hair, nail, waxing and hand and foot spa services.
ดูบริการของเรา	Explore our services
เปิด LINE เพื่อส่งรายละเอียด	Open LINE to send your details
คัดลอกรายละเอียดการจอง	Copy appointment details
คัดลอกแล้ว เปิด LINE และวางข้อความเพื่อสอบถามคิวได้เลย	Copied. Open LINE and paste the message to enquire about your appointment.
ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาใช้เบราว์เซอร์ที่รองรับหรือจดรายละเอียดจากหน้านี้	Unable to copy automatically. Please copy the details from this page.
ปรึกษาบริการและวันเวลาที่สะดวกกับทีม MY88 ได้โดยตรง	Speak with the MY88 team about services and your preferred appointment time.
ดูแลความงาม ในแบบที่เป็นคุณ	Care tailored to you
เริ่มต้นด้วยการปรึกษา	Start with a consultation
พูดคุยกับร้านเกี่ยวกับบริการที่สนใจ สภาพเส้นผม และการดูแลที่เหมาะกับคุณ	Talk to us about your preferred services, hair condition and care.
ติดต่อร้าน	Contact the salon
`.trim();
  const restoredContentPairs = `
ผลิตภัณฑ์สำหรับการดูแลเส้นผม สอบถามสินค้าและราคาปัจจุบันได้ที่ร้าน	Explore hair-care products and contact the salon for current prices and availability.
เลือกดูผลิตภัณฑ์	Explore the collection
กรุณาติดต่อร้านเพื่อยืนยันราคาและสินค้าที่มีจำหน่าย	Please contact the salon to confirm prices and availability.
หมวดหมู่สินค้า	Product categories
สอบถามสินค้า	Enquire about this product
ผลิตภัณฑ์จัดแต่งทรงผม	Hair styling products
เซรั่มเข้มข้นฟื้นฟูโครงสร้างเส้นผมชั้นลึก สำหรับผมที่ผ่านการทำเคมี	A concentrated serum for chemically treated hair.
โคลนพอกผมสูตรเข้มข้นสำหรับบำรุงรากผมและหนังศีรษะ สำหรับการดูแลเส้นผมและหนังศีรษะ	A concentrated mud treatment for the hair and scalp.
กรุณาสอบถามร้านเพื่อยืนยันราคาและรายละเอียดปัจจุบัน	Please contact the salon to confirm current prices and details.
กรุณาติดต่อร้านเพื่อยืนยันราคาและรายละเอียดก่อนซื้อ	Please confirm prices and details with the salon before purchasing.
ราคาแพ็กเกจ	Package price
กลับหน้าบัตรของขวัญ	Back to gift vouchers
ติดต่อร้านเพื่อซื้อ	Enquire with the salon
เหมาะกับผู้ที่อยากเปลี่ยนลุค ใช้เวลาประมาณ 60–90 นาที	For a new look. Approximately 60–90 minutes.
เหมาะกับผู้ที่ชอบผมมีวอลลุ่ม ใช้เวลาประมาณ 2–3 ชั่วโมง	For added volume. Approximately 2–3 hours.
เหมาะกับผู้ที่อยากผ่อนคลายและดูแลผม ใช้เวลาประมาณ 90 นาที	For relaxation and hair care. Approximately 90 minutes.
ภาพประกอบแนวทางการบริการ	Illustrative service imagery
ภาพประกอบและรายละเอียด กรุณาสอบถามร้านเพื่อยืนยันข้อมูลปัจจุบัน	Images are illustrative. Please contact the salon to confirm current details.
`.trim();
  const presentationPairs = `
หน้านี้ใช้สำหรับนำเสนอ ไม่มีการตรวจสอบรหัสผ่านหรือสร้างบัญชีจริง โปรดใช้ข้อมูลสมมติเท่านั้น	This presentation does not verify passwords or create accounts. Please use fictional information.
ทดลองเปิดหน้าบัญชีด้วยข้อมูลที่บันทึกไว้ในเบราว์เซอร์นี้	Open a sample account using information stored in this browser.
อีเมลหรือหมายเลขโทรศัพท์ (ไม่บังคับ)	Email or phone number (optional)
กรอกข้อมูลสมมติ	Enter fictional information
ใช้แสดงในหน้าบัญชีเท่านั้น ไม่มีการตรวจสอบตัวตน	Shown on the account page only; identity is not verified.
ไม่ใช้รหัสผ่านในหน้านำเสนอ	Passwords are not used in this presentation
กรุณาอย่าใช้รหัสผ่านจริง	Please do not use a real password.
บัญชีสำหรับนำเสนอ ข้อมูลเก็บชั่วคราวในเบราว์เซอร์นี้และไม่ได้ยืนยันตัวตน	This presentation account is stored temporarily in this browser and is not authenticated.
ข้อมูลที่ใช้เปิดบัญชี	Account identifier
ยินดีต้อนรับ	Welcome
ข้อมูลสำหรับการนำเสนอในเบราว์เซอร์นี้	Presentation information stored in this browser.
ยังไม่มีข้อมูลนัดหมาย	No appointment information yet.
ออกจากระบบ	Sign out
`.trim();
  const memberCopyPairs = `
ข้อมูลที่บันทึกไว้จะแสดงเฉพาะในเบราว์เซอร์นี้ ยังไม่มีการยืนยันตัวตน	Saved information is available only in this browser; identity has not been verified.
เปิดดูข้อมูลสมาชิกที่บันทึกไว้ในเบราว์เซอร์	View member information saved in this browser.
กรอกอีเมลหรือหมายเลขโทรศัพท์	Enter your email or phone number
ยังไม่รองรับการใช้รหัสผ่าน	Password sign-in is not yet available
การเข้าสู่ระบบด้วยรหัสผ่านยังไม่พร้อมใช้งาน	Password sign-in is not yet available.
ดูข้อมูลสมาชิก	View member information
กรอกข้อมูลเพื่อเริ่มต้นใช้งาน	Enter your details to get started.
ข้อมูลที่กรอกบางส่วนจะเก็บชั่วคราวในเบราว์เซอร์ และยังไม่ได้ส่งเพื่อสร้างบัญชีสมาชิก	Some details are stored temporarily in this browser and have not been submitted to create an account.
ข้อมูลเพิ่มเติม	Additional information
ยังไม่รองรับการจัดเก็บรหัสผ่าน	Password storage is not yet available.
เพื่อความเป็นส่วนตัว กรุณาแจ้งข้อมูลสุขภาพกับร้านโดยตรงเมื่อเข้ารับบริการ	For privacy, please discuss health information directly with the salon.
การตั้งค่ารูปภาพ	Photo preferences
การเผยแพร่รูปหรือวิดีโอ *	Photo and video sharing *
การบันทึกข้อมูล	Saving information
ข้อมูลและการตั้งค่านี้ยังไม่ได้ส่งถึงร้าน กรุณาแจ้งความประสงค์กับร้านโดยตรง	These details and preferences have not been sent to the salon. Please discuss your preferences with the salon directly.
รับทราบว่าข้อมูลยังไม่ได้ส่งถึงร้าน *	I understand that this information has not been sent to the salon. *
บันทึกข้อมูล	Save information
ข้อมูลเก็บชั่วคราวในเบราว์เซอร์นี้ และยังไม่มีการยืนยันตัวตน	Information is stored temporarily in this browser and identity has not been verified.
ดูข้อมูลที่บันทึกไว้ในเบราว์เซอร์นี้	View the information saved in this browser.
`.trim();
  const bookingServicePairs = `
บริการหลัก	Main service
บริการเพิ่มเติม	Additional service
บริการที่เลือก *	Selected services *
เลือกบริการที่ต้องการ แล้วเพิ่มการดูแลที่เหมาะกับคุณ	Choose your services and add the care that suits you.
ดูเมนูบริการ	View service menu
เลือกบริการเพิ่มเติม	Choose additional services
เพิ่มหรือแก้ไขบริการได้ตามต้องการ	Add or edit services to suit your needs.
ราคาและระยะเวลาเป็นข้อมูลประกอบการออกแบบ ยังไม่ได้ยืนยันกับร้าน	Prices and durations are illustrative and have not been confirmed by the salon.
เพิ่มบริการ	Add service
เลือกแล้ว	Selected
นำออก	Remove
ราคาเริ่มต้นรวมโดยประมาณ	Estimated starting total
ระยะเวลาโดยประมาณ	Estimated duration
ราคาและเวลาเป็นข้อมูลอ้างอิง กรุณายืนยันกับร้านก่อนเข้ารับบริการ	Prices and durations are indicative. Please confirm with the salon before your visit.
`.trim();
  const recoveryPairs = `
รายการนัดหมาย	Appointment requests
รายละเอียดในเบราว์เซอร์นี้ · ยังไม่ยืนยันกับร้าน	Details in this browser · not yet confirmed with the salon
ดูรายละเอียดคำขอ	View request details
ดูสรุปรายการ	View item summary
ช่างที่สนใจ	Preferred stylist
วิลล่า เวน (ข้อมูลประกอบ)	Villa Vane (illustrative profile)
เอลานา ครูซ (ข้อมูลประกอบ)	Elana Cruz (illustrative profile)
มาร์ก โอแบร์ (ข้อมูลประกอบ)	Marc Aubert (illustrative profile)
ดูรายละเอียดรายการ	View item details
สรุปรายการบริการ	Service summary
รายละเอียดคำขอที่เตรียมไว้ ยังไม่ได้ยืนยันนัดหมายหรือชำระเงิน	Prepared request details. No appointment or payment has been confirmed.
กลับไปตรวจสอบคำขอ	Back to request
พิมพ์รายการ	Print summary
บันทึกเป็น PDF	Save as PDF
ยังไม่มีรายการบริการ	No services selected yet
เลือกบริการและกรอกรายละเอียดการนัดหมายเพื่อดูสรุปรายการ	Choose services and enter appointment details to view your summary.
รายละเอียดคำขอ · ไม่ใช่ใบเสร็จหรือหลักฐานการชำระเงิน	Request details · not a receipt or proof of payment
ชื่อ	Name
วันที่ต้องการ	Preferred date
เวลาที่ต้องการ	Preferred time
รายละเอียดบริการ	Service details
จำนวน	Quantity
ราคาเริ่มต้น	Starting price
ราคาเป็นข้อมูลประกอบการออกแบบ ยังไม่ได้ยืนยันกับร้าน	Prices are illustrative and have not been confirmed by the salon.
กรุณาติดต่อร้านเพื่อยืนยันบริการ ราคา และวันเวลาที่สะดวก	Please contact the salon to confirm services, prices and your preferred time.
กลับไปหน้าบัญชี	Back to account
ดูบริการทั้งหมด	View all services
ข้อความประกอบ	Illustrative messages
ข้อความประกอบการนำเสนอ ไม่ใช่รีวิวที่ตรวจสอบแล้ว	Illustrative text, not verified customer reviews.
ทำความรู้จักทีมงาน	Meet the team
รายชื่อและภาพใช้เพื่อประกอบการนำเสนอ กรุณาสอบถามทีมงานปัจจุบันกับร้าน	Names and images are illustrative. Please contact the salon about the current team.
หากต้องการติดต่อร้าน กรุณาเปิด LINE โดยตรง	To contact the salon, open LINE directly.
เปิด LINE ของร้าน	Open the salon's LINE
`.trim();
  const commercePairs = `
สินค้าและผลิตภัณฑ์	Products
เลือกผลิตภัณฑ์สำหรับการดูแลเส้นผมในทุกวัน	Explore products for everyday hair care.
เลือกดูผลิตภัณฑ์	Explore products
ดูตะกร้าสินค้า	View cart
ค้นหาสินค้า	Search products
ค้นหาผลิตภัณฑ์	Search products
กำลังโหลดสินค้า…	Loading products…
ไม่พบสินค้าที่ค้นหา ลองเปลี่ยนคำค้นหรือหมวดหมู่	No products found. Try another search or category.
ไม่สามารถโหลดสินค้าได้ กรุณาลองใหม่อีกครั้ง	Could not load products. Please try again.
ไม่สามารถโหลดตะกร้าได้ กรุณาลองใหม่	Could not load your cart. Please try again.
ปิดรายละเอียด	Close details
ดูรายละเอียด	View details
เพิ่มลงตะกร้า	Add to cart
สินค้าหมด	Out of stock
จำนวนสินค้าในตะกร้าครบตามจำนวนที่มีแล้ว	The cart already contains all available stock.
ไม่สามารถเพิ่มสินค้าได้ กรุณาลองอีกครั้ง	Could not add the product. Please try again.
ใช้ตามคำแนะนำบนฉลากผลิตภัณฑ์	Use as directed on the product label.
ใช้งานตามคำแนะนำที่ให้มากับสินค้า	Follow the instructions supplied with the product.
เซรั่มเข้มข้นฟื้นฟูโครงสร้างเส้นผมชั้นลึก สำหรับผมที่ผ่านการทำเคมี	A concentrated serum for chemically treated hair.
โคลนพอกผมสูตรเข้มข้นสำหรับบำรุงรากผมและหนังศีรษะ สำหรับการดูแลเส้นผมและหนังศีรษะ	A concentrated mask for hair and scalp care.
← เลือกสินค้าต่อ	← Continue shopping
ตะกร้าและสั่งซื้อ	Cart and checkout
ระบบทดลอง: ไม่มีการส่งคำสั่งซื้อถึงร้านหรือเรียกเก็บเงินจริง	Preview only: no order is sent to the salon and no real payment is charged.
รายการสินค้า	Your items
ยังไม่มีสินค้าในตะกร้า	Your cart is empty.
เลือกสินค้า	Explore products
หรือ	or
เลือกบัตรของขวัญ	Choose a gift card
ข้อมูลผู้รับ	Recipient details
ชื่อผู้รับ *	Recipient name *
เบอร์โทรศัพท์ *	Phone number *
อีเมล (ไม่บังคับ)	Email (optional)
วิธีรับสินค้า	Delivery method
รับสินค้าที่ร้าน · ฟรี	Collect at the salon · Free
จัดส่งถึงบ้าน · 50 บาท (ฟรีเมื่อครบ 1,500 บาท)	Home delivery · ฿50 (free from ฿1,500)
ที่อยู่จัดส่ง *	Delivery address *
วิธีชำระเงินจำลอง	Simulated payment method
PromptPay จำลอง	Simulated PromptPay
บัตรเครดิตหรือเดบิตจำลอง	Simulated credit or debit card
ชำระที่ร้านจำลอง (รับที่ร้านเท่านั้น)	Simulated payment at salon (collection only)
ไม่ต้องกรอกข้อมูลบัตร และไม่มีการตัดเงินจริง	No card details are needed and no real payment is charged.
ผลการชำระเงินสำหรับการทดลอง	Simulated payment outcome
จำลองสำเร็จ	Simulate success
จำลองไม่สำเร็จ	Simulate failure
ยกเลิกการชำระเงินจำลอง	Cancel simulated payment
ยืนยันคำสั่งซื้อทดลอง	Confirm preview order
สรุปคำสั่งซื้อ	Order summary
ยอดสินค้า	Subtotal
ค่าจัดส่ง	Delivery
ยอดสุทธิ	Total
กรุณาตรวจสอบรายการและข้อมูลผู้รับก่อนยืนยัน	Please check your items and recipient details before confirming.
จำนวนเกินสินค้าที่มี	The quantity exceeds available stock.
ไม่สามารถปรับรายการได้	Could not update the cart.
นำออก	Remove
ทำรายการทดลองสำเร็จ	Preview order completed
ไม่มีการส่งคำสั่งซื้อถึงร้านและไม่มีการชำระเงินจริง	No order was sent to the salon and no real payment was charged.
สถานะทดลอง: รอชำระที่ร้าน	Preview status: awaiting payment at the salon
สถานะทดลอง: ชำระเงินจำลองแล้ว	Preview status: simulated payment completed
บัตรของขวัญทดลอง	Preview gift card
สถานะทดลอง: พร้อมใช้งาน · บัตรทดลอง ไม่ใช่รหัสที่ร้านรับรอง	Preview status: active · This code is not accepted by the salon.
กลับหน้าแรก	Return home
ดูบัญชีของฉัน	View my account
ไม่สามารถทำรายการได้ กรุณาตรวจสอบและลองอีกครั้ง	Could not complete the order. Please check the details and try again.
การชำระเงินทดลองไม่สำเร็จ กรุณาลองอีกครั้ง	The simulated payment failed. Please try again.
ยกเลิกการชำระเงินทดลองแล้ว	The simulated payment was cancelled.
จำนวนสินค้ามีไม่เพียงพอ กรุณาตรวจสอบตะกร้า	There is not enough stock. Please check your cart.
จำนวนสินค้ามีไม่เพียงพอ	There is not enough stock.
กรุณากรอกชื่อและเบอร์โทรศัพท์	Please enter a name and phone number.
กรุณาตรวจสอบอีเมล	Please check the email address.
กรุณากรอกที่อยู่จัดส่ง	Please enter a delivery address.
กรุณาเลือกวิธีชำระเงิน	Please choose a payment method.
กรุณาเลือกวิธีรับสินค้า	Please choose a delivery method.
บัตรของขวัญ	Gift cards
สำหรับคนพิเศษ	for someone special
เลือกบัตรของขวัญตามมูลค่าหรือแพ็กเกจบริการ พร้อมเขียนข้อความถึงผู้รับ	Choose a gift card by value or service package and add a message for the recipient.
แพ็กเกจบริการ	Service packages
บัตรของขวัญทดลองมีอายุ 180 วันนับจากวันที่ซื้อ	Preview gift cards expire 180 days after purchase.
แพ็กเกจออกแบบทรงผม	Hair design package
ปรึกษา สระ ตัด และจัดแต่งทรง	Consultation, wash, cut and styling.
แพ็กเกจจัดแต่งทรงและดัดผม	Hair styling and perm package
ปรึกษาและออกแบบลอนผม	Consultation and curl design.
แพ็กเกจดูแลเส้นผมและหนังศีรษะ	Hair and scalp treatment package
ดูแลเส้นผมและหนังศีรษะพร้อมทรีตเมนต์	Hair and scalp care with a treatment.
เลือกแพ็กเกจ	Choose package
เลือกบัตรตามมูลค่า	Choose a value gift card
เลือกของขวัญให้คนพิเศษ	Choose a gift for someone special
เลือกบัตรตามมูลค่าหรือเลือกแพ็กเกจบริการ บัตรทดลองมีอายุ 180 วัน	Choose a value gift card or service package. Preview cards expire after 180 days.
บัตรตามมูลค่า	Gift card value
แพ็กเกจออกแบบทรงผม · ฿2,500	Hair design package · ฿2,500
แพ็กเกจจัดแต่งทรงและดัดผม · ฿4,800	Hair styling and perm package · ฿4,800
แพ็กเกจดูแลเส้นผมและหนังศีรษะ · ฿6,200	Hair and scalp treatment package · ฿6,200
รายละเอียดผู้รับ	Recipient details
บัตรนี้สำหรับ	This gift is for
ตัวฉันเอง	Myself
บุคคลอื่น	Someone else
ข้อความอวยพร (ไม่บังคับ)	Gift message (optional)
เลือกบัตรเพื่อดูราคา	Choose a gift card to see the price.
เพิ่มลงตะกร้าและสั่งซื้อ	Add to cart and checkout
ไม่สามารถเพิ่มบัตรได้ กรุณาลองอีกครั้ง	Could not add the gift card. Please try again.
88/2–3 ถนนพระองค์ขาว ตำบลในเมือง อำเภอเมืองพิษณุโลก จังหวัดพิษณุโลก 65000	88/2–3 Phra Ong Khao Road, Nai Mueang, Mueang Phitsanulok, Phitsanulok 65000
จันทร์–เสาร์ 10:00–20:00 น.	Monday–Saturday 10:00–20:00
อาทิตย์ 13:00–20:00 น.	Sunday 13:00–20:00
บัตรของขวัญต้องชำระเงินทดลองก่อนออกบัตร	Gift cards require simulated payment before they are issued.
กรุณาเลือกผลการชำระเงินทดลอง	Please choose a simulated payment outcome.
รายการสินค้าไม่ถูกต้อง	The cart contains an invalid item.
รายการสินค้าซ้ำ กรุณาตรวจสอบตะกร้า	There are duplicate items. Please check your cart.
กรุณาลองสั่งซื้ออีกครั้ง	Please try placing the order again.
ไม่สามารถเปิดคำสั่งซื้อของบัญชีอื่น	This order belongs to another account.
ยังไม่ได้กำหนดบริการข้อมูลสำหรับระบบจริง	The live data service has not been configured.
`.trim();
  const bookingPreviewPairs = `
เลือกบริการ ดูราคาและระยะเวลา แล้วเลือกวันเวลาที่สะดวก	Choose your services, view prices and duration, then select a convenient time.
ดูราคาและระยะเวลาโดยประมาณ แล้วเลือกบริการที่ต้องการ	View estimated prices and duration, then choose your services.
เลือกบริการ วันเวลา และกรอกข้อมูลเพื่อตรวจสอบการจอง	Choose services and a date and time, then enter your details to review your booking.
ตรวจสอบรายละเอียดก่อนยืนยัน	Review your details before confirming.
ยืนยันการจองในระบบทดลอง	Confirm your preview booking.
รายการจองของคุณ	Your booking selection
ราคารวมโดยประมาณ	Estimated total
ราคาและระยะเวลาสำหรับระบบทดลอง	Preview prices and duration
เลือกความยาวผม	Choose hair length
เลือกราคาที่ตรงกับความยาวผมของคุณ	Choose the option for your hair length.
ผมสั้น	Short hair
ผมประบ่า	Shoulder-length hair
ผมยาว	Long hair
ผมยาวพิเศษ	Extra-long hair
เพิ่มในรายการจอง	Add to booking
ช่างคนไหนก็ได้	Any stylist
เบอร์โทรศัพท์ *	Phone number *
อีเมล (ไม่บังคับ)	Email (optional)
ไม่มีหมายเหตุเพิ่มเติม	No additional note
ต้องการปรึกษาก่อนรับบริการ	Consultation before the service
ต้องการให้ติดต่อก่อนนัด	Contact me before the appointment
กำลังตรวจสอบเวลาว่างในระบบทดลอง	Checking preview availability…
เวลาว่างในระบบทดลอง · เลือกเวลาเริ่มต้น	Preview availability · choose a start time
ไม่มีเวลาว่างสำหรับวันที่เลือก กรุณาเลือกวันอื่น	No times available on this date. Please choose another date.
กรุณาเลือกเวลาว่างก่อนดำเนินการต่อ	Choose an available time to continue.
ระบบทดลอง: การจองจะไม่ส่งถึงร้านและไม่ถือเป็นการยืนยันคิวจริง	Preview only: no booking is sent to the salon or confirmed.
ตรวจสอบรายละเอียดก่อนยืนยันการจองทดลอง	Review the details before confirming your preview booking.
เลือกบริการและวันเวลาที่ต้องการเพื่อเริ่มต้น	Choose services and a date and time to get started.
ระบบทดลอง: รายการนี้ไม่ส่งถึงร้านและไม่ถือเป็นการยืนยันคิวจริง สามารถเปลี่ยนแปลงหรือยกเลิกการจองทดลองได้	Preview only: this is not sent to the salon or a confirmed appointment. You can change or cancel this preview booking.
ยืนยันการจองทดลอง	Confirm preview booking
ยืนยันการจองทดลองแล้ว	Preview booking confirmed
บันทึกการจองทดลองแล้ว	Preview booking saved
รายการนี้เป็นการทดลอง ร้านยังไม่ได้รับข้อมูลและยังไม่มีการยืนยันคิวจริง	This is a preview. The salon has not received the details and no appointment is confirmed.
ยกเลิกการจองทดลองแล้ว	Preview booking cancelled
การยกเลิกนี้เป็นส่วนหนึ่งของระบบทดลอง ร้านไม่ได้รับการแจ้ง	This is a preview cancellation. The salon has not been notified.
เพิ่มลงปฏิทิน	Add to calendar
กลับหน้าแรก	Back to home
ราคารวมและระยะเวลาโดยประมาณสำหรับระบบทดลอง	Estimated preview total and duration
ไม่สามารถแสดงบริการได้ในขณะนี้	Services are currently unavailable.
ไม่สามารถดำเนินการจองได้ในขณะนี้	Booking is currently unavailable.
ไม่สามารถแสดงรายการจองได้ในขณะนี้	Bookings are currently unavailable.
`.trim();
  const accountPairs = `
ข้อมูลสมาชิก	Member information
ข้อมูลที่ใช้เปิดบัญชี	Account identifier
ชื่อ - นามสกุล	Full name
ชื่อเล่น	Nickname
หมายเลขโทรศัพท์	Phone number
อีเมล	Email
ที่อยู่จัดส่ง	Delivery address
แก้ไขข้อมูล	Edit details
ชื่อ	First name
นามสกุล	Last name
บันทึก	Save
ยกเลิก	Cancel
ออกจากระบบ	Sign out
ยินดีต้อนรับ	Welcome
จัดการการจองและดูรายการของคุณได้ที่นี่	Manage your bookings and view your items here.
ดูประวัติการเข้ารับบริการ	View service history
การจองของฉัน	My bookings
คำสั่งซื้อของฉัน	My orders
บัตรของขวัญของฉัน	My gift cards
กำลังโหลดรายการจอง	Loading bookings…
กำลังโหลดคำสั่งซื้อ	Loading orders…
กำลังโหลดบัตรของขวัญ	Loading gift cards…
ประวัติการเข้ารับบริการ	Service history
ดูรายละเอียดการเข้ารับบริการของคุณ	View details of your previous services.
ดูข้อมูลสาธิต	View demo data
กลับไปยังประวัติของฉัน	Back to my history
ข้อมูลสาธิตจากต้นแบบหลังบ้าน ไม่ใช่ประวัติหรือหลักฐานการชำระเงินของบัญชีนี้	Demo data from a back-office prototype; it is not this account's history or proof of payment.
ค้นหาบริการ	Search services
ชื่อบริการ	Service name
ตั้งแต่วันที่	From date
ถึงวันที่	To date
ประเภทบริการ	Service category
ทุกประเภท	All categories
ทำสีและดูแลผม	Hair color and care
ตัดผม	Haircut
เรียงลำดับ	Sort by
ใหม่ไปเก่า	Newest first
เก่าไปใหม่	Oldest first
ล้างตัวกรอง	Clear filters
รายละเอียดประวัติบริการ	Service history details
ปิดรายละเอียด	Close details
รอยืนยัน (ทดลอง)	Awaiting confirmation (preview)
ยืนยันแล้ว (ทดลอง)	Confirmed (preview)
เสร็จสิ้น (ทดลอง)	Completed (preview)
ยกเลิกแล้ว	Cancelled
ชำระแล้ว (ทดลอง)	Paid (preview)
รอชำระเงิน	Awaiting payment
กำลังเตรียมสินค้า	Processing
จัดส่งแล้ว	Shipped
ใช้งานได้ (ทดลอง)	Active (preview)
หมดอายุ	Expired
เปลี่ยนวันและเวลาจอง	Change booking date and time
วันที่ต้องการ	Preferred date
เวลาที่ต้องการ	Preferred time
บันทึกวันและเวลา	Save date and time
ปิด	Close
กำลังตรวจสอบเวลา	Checking availability…
เลือกเวลา	Choose a time
เวลาสิ้นสุดขึ้นอยู่กับบริการที่เลือก	The finishing time depends on the selected services.
ยังไม่มีรายการจอง	You have no bookings yet.
เลือกบริการ	Choose services
ช่างคนไหนก็ได้	Any stylist
ดูรายละเอียด	View details
เปลี่ยนวันและเวลา	Change date and time
ยกเลิกการจอง	Cancel booking
รายการเดิม	Earlier requests
ไม่ระบุ	Not specified
ยกเลิกรายการเดิมแล้ว	Earlier request cancelled
คำขอเดิมยังไม่ได้ส่งถึงร้าน	The earlier request has not been sent to the salon.
ยังไม่มีคำสั่งซื้อ	You have no orders yet.
เลือกซื้อสินค้า	Explore products
ยังไม่มีบัตรของขวัญ	You have no gift cards yet.
ดูบัตรของขวัญ	View gift cards
ไม่สามารถโหลดข้อมูลได้ กรุณาลองอีกครั้ง	Could not load the information. Please try again.
ไม่สามารถเปิดข้อมูลได้	Could not open the information.
บันทึกข้อมูลเรียบร้อย	Details saved.
ไม่สามารถบันทึกข้อมูลได้	Could not save the information.
ข้อมูลสาธิต · ไม่ใช่หลักฐานการชำระเงิน	Demo data · not proof of payment
วันที่	Date
เวลา	Time
บริการ	Service
ช่าง	Stylist
หมายเลขนัดหมาย	Appointment number
หมายเลขบิล	Bill number
รายการสินค้า	Items
ยอดก่อนส่วนลด	Subtotal
ยอดสุทธิ	Total
วิธีชำระ	Payment method
ผลลัพธ์	Result
ดูรายละเอียดบิลสาธิต	View demo bill details
ไม่พบประวัติการใช้บริการในช่วงเวลาที่เลือก	No service history found for the selected dates.
ยังไม่มีประวัติการเข้ารับบริการ	You have no service history yet.
ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง	Try another search or clear the filters.
เมื่อมีข้อมูลจากระบบสมาชิก ประวัติของคุณจะแสดงที่นี่	Your service history will appear here when it is available.
รายการสาธิต	Demo item
จองบริการนี้อีกครั้ง	Book this service again
จำนวนครั้ง	Visits
ยอดรวมรายการสาธิต	Demo total
บริการล่าสุด	Latest service
คะแนนสมาชิก	Member points
ระดับสมาชิก	Membership tier
กำลังโหลดประวัติ	Loading history…
กำลังโหลดข้อมูล…	Loading…
ลองอีกครั้ง	Try again
เงินสด	Cash
โอนเงิน	Bank transfer
สีสม่ำเสมอและผมเงาขึ้น	Even color and shinier hair
`.trim();
  const finalRefinementPairs = `
เลือกบัตรตามมูลค่าหรือเลือกแพ็กเกจบริการ บัตรมีอายุ 180 วันนับจากวันที่ซื้อ	Choose a gift card value or service package. Cards are valid for 180 days from purchase.
บัตรเครดิตหรือเดบิต	Credit or debit card

เลือกบริการได้หลายรายการ	Choose multiple services
เลือกช่างและเวลาที่ต้องการ	Choose a stylist and time
เลือกบริการและสอบถามรายชื่อช่างที่ให้บริการได้กับร้าน	Choose a service and ask the salon which stylists are available.
สอบถามรายละเอียดบริการและช่างที่ให้บริการได้กับร้านโดยตรง	Ask the salon directly about services and available stylists.
ดูคลังภาพทั้งหมด	View all images

ตรวจสอบรายละเอียดก่อนยืนยัน	Review your details before confirming.
เลือกเวลาเริ่มต้นที่ต้องการ	Choose your preferred start time.
ตรวจสอบบริการและวันเวลาที่ต้องการก่อนดำเนินการต่อ	Review your services and preferred date and time before continuing.
กำลังตรวจสอบเวลา	Checking availability…
ราคาและระยะเวลาโดยประมาณ	Estimated price and duration
ตรวจสอบรายละเอียดก่อนยืนยันรายการ	Review the details before confirming.
ราคารวมและระยะเวลาโดยประมาณ	Estimated total and duration
รายการนี้ยังไม่ได้ส่งถึงร้าน และยังไม่ได้รับการยืนยันคิว กรุณาติดต่อร้านก่อนเข้ารับบริการ	This request has not been sent to the salon or confirmed. Please contact the salon before visiting.
ยืนยันรายการ	Confirm details
บันทึกรายการแล้ว	Details saved
ร้านยังไม่ได้รับข้อมูลและยังไม่ได้ยืนยันคิว กรุณาติดต่อร้านก่อนเข้ารับบริการ	The salon has not received these details or confirmed the appointment. Please contact the salon before visiting.
ยกเลิกรายการแล้ว	Entry cancelled
รายการถูกยกเลิกในหน้านี้ ร้านยังไม่ได้รับแจ้งการยกเลิก	This entry was cancelled here. The salon has not been notified.
รายการนี้ยังไม่ได้ส่งถึงร้านและไม่ใช่หลักฐานการชำระเงิน	This entry has not been sent to the salon and is not proof of payment.
สรุปรายการ · ไม่ใช่ใบเสร็จหรือหลักฐานการชำระเงิน	Summary · not a receipt or proof of payment
ยอดนี้ไม่ใช่ยอดชำระเงินจริง	This is not a real payment.
รายละเอียดรายการ	Entry details
รายการประกอบ ไม่ใช่ใบเสร็จหรือหลักฐานการชำระเงิน	Illustrative entry, not a receipt or proof of payment
ไม่พบรายการที่เลือก	The selected entry was not found.
วิธีชำระเงินที่ต้องการ	Preferred payment method
ชำระที่ร้าน (รับที่ร้านเท่านั้น)	Pay at the salon (collection only)
รายการนี้จะไม่ส่งถึงร้าน ไม่มีการชำระเงินจริง และรหัสบัตรของขวัญยังใช้ที่ร้านไม่ได้ กรุณาอย่ากรอกข้อมูลบัตร	This order will not be sent to the salon, no real payment will be made, and gift card codes cannot be redeemed. Please do not enter card details.
รายการไม่ได้ส่งถึงร้าน ไม่มีการชำระเงินจริง และรหัสบัตรของขวัญยังใช้ที่ร้านไม่ได้	This order was not sent to the salon, no real payment was made, and gift card codes cannot be redeemed.
สถานะการชำระเงิน: ไม่มีการชำระเงินจริง	Payment status: no real payment was made
รหัสนี้ยังไม่สามารถใช้ที่ร้านได้	This code cannot be redeemed at the salon.
บัตรของขวัญมีอายุ 180 วันนับจากวันที่ซื้อ	Gift cards are valid for 180 days from purchase.
เลือกบัตรตามมูลค่าหรือเลือกแพ็กเกจบริการ บัตรมีอายุ 180 วัน	Choose a gift card value or a service package. Cards are valid for 180 days.
บัญชีนี้ใช้ได้เฉพาะเบราว์เซอร์นี้ ข้อมูลไม่ได้ส่งถึงร้าน กรุณาอย่าใช้รหัสผ่านที่ใช้จริง	This account is available only in this browser; information is not sent to the salon. Do not use a real password.
บัญชีนี้ใช้ได้เฉพาะเบราว์เซอร์นี้ จึงไม่สามารถกู้รหัสผ่านทางอีเมลได้	This account is available only in this browser, so email password recovery is unavailable.
ข้อมูลบัญชีและความเป็นส่วนตัว	Account information and privacy
ข้อมูลนี้อยู่ในเบราว์เซอร์ที่ใช้งานและไม่ได้ส่งถึงร้าน โปรดอย่ากรอกข้อมูลสุขภาพหรือรหัสผ่านที่ใช้จริง	This information remains in this browser and is not sent to the salon. Do not enter health details or a real password.
รับทราบข้อมูลบัญชีและความเป็นส่วนตัว *	I acknowledge the account information and privacy notice *
ข้อมูลบัญชีและรายการอยู่ในเบราว์เซอร์นี้ และไม่ได้ส่งถึงร้าน	Your account and entries remain in this browser and are not sent to the salon.
สมัครสมาชิกสำเร็จ กรุณาเข้าสู่ระบบ	Registration complete. Please sign in.
ยังไม่ได้ส่งถึงร้าน	Not sent to the salon
ยังไม่ได้รับการยืนยันจากร้าน	Not confirmed by the salon
รายการที่บันทึก	Saved entry
ยังไม่มีการชำระเงินจริง	No real payment has been made
ยังไม่ได้ชำระเงิน	Not paid
ยังใช้ที่ร้านไม่ได้	Not redeemable at the salon
รายการประกอบนี้ไม่ใช่ประวัติการใช้บริการหรือหลักฐานการชำระเงินจริง	These illustrative entries are not actual service history or proof of payment.
รายการประกอบ · ไม่ใช่ประวัติหรือหลักฐานการชำระเงินจริง	Illustrative entry · not actual history or proof of payment
ดูรายการประกอบ	View illustrative entries
รายการประกอบ	Illustrative entry
ดูรายละเอียดรายการ	View entry details
ยอดรวมรายการ	Total
ชื่อและภาพประกอบ ไม่ใช่รายชื่อช่างปัจจุบัน	Names and images are illustrative, not the current stylist list.
โปรไฟล์ประกอบ	Illustrative profile
ดูภาพ	View image
ปิดภาพ	Close image
ภาพก่อนหน้า	Previous image
ภาพถัดไป	Next image
ภาพประกอบไอเดียทรงผมและความงามสำหรับลุคในแบบของคุณ	Illustrated hair and beauty ideas for your look.
ไอเดียความงาม	Beauty inspiration
ไอเดียทรงผมและความงาม	Hair and beauty inspiration
ภาพประกอบสำหรับค้นหาไอเดียทรงผม เล็บ และขนตา	Illustrations for hair, nail and lash inspiration.
ภาพประกอบไอเดียสีผมโทนธรรมชาติ	Illustration of natural hair color ideas
ภาพประกอบไอเดียเล็บโทนเรียบ	Illustration of minimalist nail ideas
ภาพประกอบไอเดียขนตาลุคธรรมชาติ	Illustration of natural lash ideas
แสดงไอเดียทั้งหมด 6 รายการ	Showing all 6 ideas
การให้บริการ	Services
บรรยากาศร้าน	Salon atmosphere
ภาพประกอบบรรยากาศ	Illustrative images of the atmosphere
พูดคุยกับ MY88 SALON เพื่อสอบถามบริการและนัดหมาย	Contact MY88 SALON about services and appointments.
ช่องทางติดต่อร้าน	Contact the salon
โทรศัพท์	Telephone
จันทร์–เสาร์ 10:00–20:00 น. · อาทิตย์ 13:00–20:00 น.	Monday–Saturday 10:00–20:00 · Sunday 13:00–20:00
แชทกับร้านทาง LINE ↗	Chat with the salon on LINE ↗
ผลิตภัณฑ์	Products
ผลิตภัณฑ์ทั้งหมด	All products
สำรวจผลิตภัณฑ์	Explore products
ค้นหาผลิตภัณฑ์	Search products
หมวดหมู่ผลิตภัณฑ์	Product categories
กำลังโหลดผลิตภัณฑ์…	Loading products…
ไม่พบผลิตภัณฑ์ที่ค้นหา ลองเปลี่ยนคำค้นหรือหมวดหมู่	No products found. Try another search or category.
ผลิตภัณฑ์ดูแลเส้นผมและความงามสำหรับการดูแลตัวเองในทุกวัน	Hair and beauty products for everyday care.
ผลิตภัณฑ์มีจำหน่ายที่ร้าน MY88 SALON · ภาพและข้อมูลเป็นภาพประกอบ กรุณาสอบถามร้านเพื่อยืนยัน	Products are available at MY88 SALON. Images and details are illustrative; please confirm with the salon.
บัตรของขวัญนี้เป็นรายการทดลอง ยังใช้ที่ร้านไม่ได้ กรุณาสอบถามร้านเพื่อยืนยันรายละเอียด	These gift cards are previews and cannot be redeemed. Please confirm details with the salon.
เลือกบัตรตามมูลค่าหรือเลือกแพ็กเกจบริการ รายการนี้เป็นรายการทดลองและยังใช้ที่ร้านไม่ได้	Choose a gift value or service package. This is a preview and cannot be redeemed.
เลือกบริการ ช่าง วันและเวลา แล้วตรวจสอบรายละเอียดการจอง	Choose services, a stylist, date and time, then review your appointment.
เป็นสมาชิก MY88 SALON อยู่แล้ว?	Already a MY88 SALON member?
เข้าสู่ระบบเพื่อจองคิวได้รวดเร็วยิ่งขึ้น	Sign in for faster booking
2 เลือกช่าง วัน เวลา และโต๊ะ	2 Choose stylist, date, time and table
เลือกโต๊ะรับบริการ	Choose a service table
เลือกโต๊ะหรือให้ร้านช่วยจัดโต๊ะที่เหมาะสมกับบริการของคุณ	Choose a table or let the salon arrange one suited to your services.
การเลือกโต๊ะนี้เป็นตัวอย่าง ยังไม่ได้ส่งถึงร้านหรือยืนยันโต๊ะจริง	This table selection is a preview and has not been sent to the salon or confirmed.
เลือกวันและเวลาเพื่อดูโต๊ะที่ว่าง	Choose a date and time to see available tables.
ให้ร้านเลือกโต๊ะให้	Let the salon choose
ทางร้านจะจัดโต๊ะที่เหมาะสมกับบริการของคุณ	The salon will arrange a table suited to your services.
โต๊ะรับบริการ	Service table
ว่าง	Available
ไม่ว่าง	Unavailable
ไม่รองรับบริการ	Not suitable for these services
กำลังตรวจสอบโต๊ะ	Checking tables…
โต๊ะที่เลือกไม่ว่างหรือไม่รองรับบริการ กรุณาเลือกโต๊ะใหม่	The selected table is unavailable or unsuitable. Please choose again.
โต๊ะที่คุณเลือกไม่ว่างในช่วงเวลานี้แล้ว กรุณาเลือกโต๊ะอื่น	That table is no longer available for this time. Please choose another table.
บริการที่เลือกอาจต้องเปลี่ยนโต๊ะ กรุณาให้ร้านจัดโต๊ะให้	These services may require multiple tables. Please let the salon arrange them.
ไม่มีโต๊ะว่างในช่วงเวลานี้ กรุณาเลือกเวลาอื่น	No tables are available for this time. Please choose another time.
กรุณาเลือกโต๊ะที่ว่าง หรือเลือกให้ร้านจัดโต๊ะ	Choose an available table or let the salon arrange one.
กรุณาเลือกโต๊ะ	Please choose a table
โต๊ะที่เลือกไม่รองรับบริการทั้งหมด กรุณาให้ร้านจัดโต๊ะให้	The chosen table cannot accommodate all services. Please let the salon arrange them.
แก้ไขโต๊ะ	Edit table
เวลาเริ่มต้น	Start time
เวลาสิ้นสุดโดยประมาณ	Estimated finish time
เปลี่ยนโต๊ะ	Change table
เปลี่ยนโต๊ะรับบริการ	Change service table
บันทึกโต๊ะ	Save table
การเลือกโต๊ะนี้เป็นตัวอย่าง ยังไม่ได้ส่งถึงร้าน	This table selection is a preview and has not been sent to the salon.
สรุปก่อนยืนยัน	Review summary
แก้ไข	Edit
เพิ่มหรือแก้ไขบริการ	Add or edit services
ยืนยัน	Confirm
ข้อมูลผู้จอง	Booking contact
ข้อมูลติดต่อนี้ใช้สำหรับการจองครั้งนี้เท่านั้น	These contact details are used only for this booking.
แก้ไขข้อมูลติดต่อ	Edit contact details
เสร็จสิ้นการแก้ไข	Done editing
ยังไม่มีชื่อ	Name needed
ยังไม่มีข้อมูลติดต่อ	Contact details needed
ผลิตภัณฑ์ที่เกี่ยวข้อง	Related products
ดูผลิตภัณฑ์ทั้งหมด	View all products
ดูรายละเอียด →	View details →
คุณสมบัติ	Features
ประโยชน์	Benefits
เหมาะสำหรับ	Suitable for
ตรวจสอบบัตรของขวัญ	Review gift card
รายการนี้ไม่ได้ส่งถึงร้าน ไม่มีการชำระเงินจริง และรหัสบัตรของขวัญยังใช้ที่ร้านไม่ได้	This is not sent to the salon, no payment is made, and the gift card code cannot be redeemed.
รายการไม่ได้ส่งถึงร้าน ไม่มีการชำระเงินจริง และรหัสนี้ยังใช้ที่ร้านไม่ได้	This is not sent to the salon, no payment is made, and this code cannot be redeemed.
บันทึกบัตรของขวัญ	Save gift card
บันทึกบัตรของขวัญแล้ว	Gift card saved
แก้ไขข้อมูล	Edit details
ดูบัตรของขวัญของฉัน	View my gift cards
ไม่สามารถโหลดผลิตภัณฑ์ได้ กรุณาลองใหม่อีกครั้ง	Unable to load products. Please try again.
วิธีใช้งาน	How to use
ดูเส้นทาง	Get directions
กลับด้านบน	Back to top
สงวนลิขสิทธิ์ทั้งหมด	All rights reserved.
บริการและราคา	Services & prices
ผลงาน	Portfolio
เกี่ยวกับร้าน	About
ร้านค้า	Products
`.trim();
  const dictionary = new Map([pairs, servicePairs, memberPairs, otherPairs, extraPairs, remainingPairs, auditPairs, productionPairs, restoredContentPairs, presentationPairs, memberCopyPairs, bookingServicePairs, recoveryPairs, commercePairs, bookingPreviewPairs, accountPairs, finalRefinementPairs].join('\n').split('\n').map(line => line.split('\t')).filter(parts => parts.length === 2));
  // Decorative arrows now live in SVG; keep existing translations for the text around them.
  for (const [key,value] of Array.from(dictionary.entries())) {
    const clean=text=>text.replace(/^[←→↑↓↗]\s*|\s*[←→↑↓↗]$/g,'').trim();
    const source=clean(key), translated=clean(value);
    if(source!==key && source && !dictionary.has(source))dictionary.set(source,translated);
  }
  const originals = new WeakMap();
  const attrOriginals = new WeakMap();
  const attrs = ['placeholder', 'aria-label', 'alt', 'title'];
  let language = 'th';
  try { language = localStorage.getItem('my88ContactLanguage') === 'en' ? 'en' : 'th'; } catch (error) {}

  function translateText(value) {
    const lead = value.match(/^\s*/)[0], trail = value.match(/\s*$/)[0];
    const key = value.trim().replace(/\s+/g, ' ');
    let result = dictionary.get(key);
    if (!result) {
      let match;
      const serviceItem = value => {
        const parts = value.split(' · ');
        return parts.map(part => {
          const variant = part.match(/^(.+) \((.+)\)$/);
          if (variant && dictionary.has(variant[1])) return `${dictionary.get(variant[1])} (${dictionary.get(variant[2]) || variant[2]})`;
          return dictionary.get(part) || part.replace(/^(\d+) นาที$/, '$1 min');
        }).join(' · ');
      };
      if ((match = key.match(/^(เริ่มต้น )?฿([\d,]+) · (\d+) นาที$/))) result = `${match[1] ? 'From ' : ''}฿${match[2]} · ${match[3]} min`;
      else if ((match = key.match(/^(.*?) · ฿([\d,]+) · (\d+) นาที$/))) result = `${serviceItem(match[1])} · ฿${match[2]} · ${match[3]} min`;
      else if (key.includes(' · ฿') && key.split(' / ').every(part => /^.+ · ฿[\d,]+$/.test(part) && dictionary.has(part.split(' · ')[0].replace(/ \(.+\)$/, '')))) result = key.split(' / ').map(serviceItem).join(' / ');
      else if ((match = key.match(/^โต๊ะรับบริการ: (.+)$/))) result = `Service table: ${dictionary.get(match[1]) || match[1]}`;
      else if ((match = key.match(/^โต๊ะ (T\d+) \(ตัวอย่าง\)$/))) result = `Table ${match[1]} (preview)`;
      else if ((match = key.match(/^ให้ร้านเลือกโต๊ะให้ · (T\d+) \(ตัวอย่าง\)$/))) result = `Salon-arranged table · ${match[1]} (preview)`;
      else if ((match = key.match(/^สิ้นสุดโดยประมาณ (\d{2}:\d{2}) น\.$/))) result = `Estimated finish ${match[1]}`;
      else if ((match = key.match(/^หมายเลขการจอง (.+)$/))) result = `Booking reference ${match[1]}`;
      else if ((match = key.match(/^บริการ: (.+)$/)) && match[1].includes(' · ')) result = 'Services: ' + match[1].split(' / ').map(serviceItem).join(' / ');
      else       if ((match = key.match(/^(.+) \((ผมสั้น|ผมประบ่า|ผมยาว|ผมยาวพิเศษ)\)$/)) && dictionary.has(match[1])) {
        const lengths = {'ผมสั้น':'short hair','ผมประบ่า':'shoulder-length hair','ผมยาว':'long hair','ผมยาวพิเศษ':'extra-long hair'};
        result = dictionary.get(match[1]) + ' (' + lengths[match[2]] + ')';
      }
      else if ((match = key.match(/^ระยะเวลารวมโดยประมาณ (\d+) นาที \(ตัวอย่าง\) · (.+)$/))) {
        const detail = match[2].startsWith('อาจเกิน') ? 'May run past closing; please confirm a suitable time with the salon.' : 'Actual duration and availability must be confirmed with the salon.';
        result = `Estimated total ${match[1]} minutes (example) · ${detail}`;
      }
      else if ((match = key.match(/^ราคาเริ่มต้นรวม: ฿([\d,]+) · เวลาประมาณ (\d+) นาที \(ยังไม่ใช่ราคายืนยัน\)$/))) result = `Starting total: ฿${match[1]} · approximately ${match[2]} minutes (not a confirmed price)`;
      else if (key === 'ราคาเริ่มต้นรวม: —') result = 'Starting total: —';
      else if ((match = key.match(/^(\d+) นาที$/))) result = `${match[1]} min`;
      else if ((match = key.match(/^เลือกแล้ว (\d+) รายการ$/))) result = `${match[1]} selected`;
      else if ((match = key.match(/^ราคาอ้างอิงเริ่มต้น ฿([\d,]+) · ประมาณ (\d+) นาที$/))) result = `Indicative price from ฿${match[1]} · approx. ${match[2]} min`;
      else if (key.includes(' · ') && key.split(' · ').every(part => dictionary.has(part))) result = key.split(' · ').map(part => dictionary.get(part)).join(' · ');
      else if (key.split(' · ').every(part => { const item = part.match(/^(.+) × (\d+)$/); return item && dictionary.has(item[1]); })) result = key.split(' · ').map(part => { const item = part.match(/^(.+) × (\d+)$/); return `${dictionary.get(item[1])} × ${item[2]}`; }).join(' · ');
      else if ((match = key.match(/^(฿[\d,]+) · (\d+) นาที$/))) result = `${match[1]} · ${match[2]} min`;
      else if ((match = key.match(/^(.+) · (\d{2}:\d{2}) น\. · (.+)$/))) result = `${match[1]} · ${match[2]} · ${dictionary.get(match[3]) || match[3]}`;
      else if ((match = key.match(/^(.+) · (฿[\d,]+) · (.+)$/)) && dictionary.has(match[3])) result = `${match[1]} · ${match[2]} · ${dictionary.get(match[3])}`;
      else if ((match = key.match(/^(฿[\d,]+) · หมดอายุ (.+)$/))) result = `${match[1]} · Expires ${match[2]}`;
      else if ((match = key.match(/^ค่าจัดส่ง (฿[\d,]+) · ยอดรวม (฿[\d,]+)$/))) result = `Delivery ${match[1]} · Total ${match[2]}`;
      else if ((match = key.match(/^รหัสอ้างอิง (.+)$/))) result = `Reference ${match[1]}`;
      else if ((match = key.match(/^ช่าง (.+)$/))) result = `Stylist ${dictionary.get(match[1]) || match[1]}`;
      else if ((match = key.match(/^แสดง (\d+) รายการ$/))) result = `Showing ${match[1]} items`;
      else if ((match = key.match(/^(\d+) ครั้ง$/))) result = `${match[1]} visits`;
      else if ((match = key.match(/^(\d+) คะแนน$/))) result = `${match[1]} points`;
      else if ((match = key.match(/^(.+) — (฿[\d,]+)$/))) result = `${serviceItem(match[1])} — ${match[2]}`;
      else if ((match = key.match(/^(.+) — ไม่ว่าง$/))) result = `${match[1]} — Unavailable`;
      else if ((match = key.match(/^มีสินค้า (\d+) ชิ้น$/))) result = `${match[1]} in stock`;
      else if ((match = key.match(/^รหัสสินค้า (.+)$/))) result = `SKU ${match[1]}`;
      else if ((match = key.match(/^เพิ่ม (.+) ลงตะกร้าแล้ว$/))) result = `${dictionary.get(match[1]) || match[1]} was added to your cart.`;
      else if ((match = key.match(/^(เพิ่ม|ลด)จำนวน (.+)$/))) result = `${match[1] === 'เพิ่ม' ? 'Increase' : 'Decrease'} quantity of ${dictionary.get(match[2]) || match[2]}`;
      else if ((match = key.match(/^แสดงไอเดีย (\d+) รายการ$/))) result = `Showing ${match[1]} ideas`;
      else if ((match = key.match(/^หมายเลขรายการ (.+)$/))) result = `Reference ${match[1]}`;
      else if ((match = key.match(/^หมายเลขคำสั่งซื้อ (.+)$/))) result = `Order number ${match[1]}`;
      else if ((match = key.match(/^ยอดรวม (฿[\d,]+)$/))) result = `Total ${match[1]}`;
      else if ((match = key.match(/^มูลค่า (฿[\d,]+)$/))) result = `Value ${match[1]}`;
      else if ((match = key.match(/^รหัส (.+)$/))) result = `Code ${match[1]}`;
      else if ((match = key.match(/^สำหรับ (.+)$/))) result = `For ${dictionary.get(match[1]) || match[1]}`;
      else if ((match = key.match(/^หมดอายุ (.+)$/))) result = `Expires ${match[1]}`;
      else if ((match = key.match(/^บัตรของขวัญมูลค่า (฿[\d,]+) × (\d+) · (฿[\d,]+)$/))) result = `${match[1]} gift card × ${match[2]} · ${match[3]}`;
      else if ((match = key.match(/^บัตรของขวัญมูลค่า (฿[\d,]+) · (฿[\d,]+)$/))) result = `${match[1]} gift card · ${match[2]}`;
      else if ((match = key.match(/^ภาพประกอบ(.+)$/)) && dictionary.has(match[1])) result = `Illustrative image: ${dictionary.get(match[1])}`;
      else if ((match = key.match(/^บัตรของขวัญมูลค่า (฿[\d,]+)$/))) result = `${match[1]} gift card`;
      else if ((match = key.match(/^(.+) · (฿[\d,]+)$/)) && dictionary.has(match[1])) result = `${dictionary.get(match[1])} · ${match[2]}`;
      else if ((match = key.match(/^(.+) × (\d+) · (฿[\d,]+)$/)) && dictionary.has(match[1])) result = `${dictionary.get(match[1])} × ${match[2]} · ${match[3]}`;
      else if ((match = key.match(/^(\d+) นาที$/))) result = `${match[1]} min`;
      else if ((match = key.match(/^นำ (.+) ออกจากรายการ$/)) && dictionary.has(match[1])) result = `Remove ${dictionary.get(match[1])} from selection`;
      else if ((match = key.match(/^พบบริการ (\d+) รายการ$/))) result = `${match[1]} services found`;
      else if ((match = key.match(/^แสดงผลงานตัวอย่าง (\d+) รายการ$/))) result = `Showing ${match[1]} examples`;
      else if ((match = key.match(/^(\d+) รายการ$/))) result = `${match[1]} services`;
      else if ((match = key.match(/^(.*?) ราคา (฿[\d,]+)$/)) && dictionary.has(match[1])) result = `${dictionary.get(match[1])} — ${match[2]}`;
      else if ((match = key.match(/^ลบ (.+)$/)) && dictionary.has(match[1])) result = `Remove ${dictionary.get(match[1])}`;
      else if ((match = key.match(/^(ดู|ซ่อน)บริการที่เลือก (\d+) รายการ$/))) result = `${match[1] === 'ดู' ? 'Show' : 'Hide'} ${match[2]} selected services`;
      else if ((match = key.match(/^ภาพประกอบบริการ(.+)$/)) && dictionary.has(match[1])) result = `Illustrative image: ${dictionary.get(match[1])}`;
      else if ((match = key.match(/^เลือกบริการ(.+)$/)) && dictionary.has(match[1])) result = `Select ${dictionary.get(match[1])}`;
      else if ((match = key.match(/^รีวิว (\d+) จาก (\d+)$/))) result = `Review ${match[1]} of ${match[2]}`;
      else if ((match = key.match(/^บริการ: (.+)$/))) result = 'Services: ' + match[1].split(' และ ').map(part => dictionary.get(part) || (part === 'ยังไม่ได้เลือก' ? 'none selected' : part)).join(' and ');
      else if ((match = key.match(/^ช่าง: (.+)$/))) result = 'Stylist: ' + (dictionary.get(match[1]) || match[1]);
      else if (key === 'วันและเวลา: ยังไม่ได้เลือกวัน ยังไม่ได้เลือกเวลา') result = 'Date and time: not selected';
      else if (key.startsWith('วันและเวลา: ')) result = key.replace('วันและเวลา: ', 'Date and time: ').replace('ยังไม่ได้เลือกวัน', 'no date selected').replace('ยังไม่ได้เลือกเวลา', 'no time selected').replace(' เวลา ', ' at ').replace(' น.', '');
      else if (key.includes(' และ ')) { const parts = key.split(' และ '); if (parts.every(part => dictionary.has(part))) result = parts.map(part => dictionary.get(part)).join(' and '); }
    }
    return result ? lead + result + trail : value;
  }
  function updateText(node) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, textarea, .contact-bar')) return;
    const old = originals.get(node);
    if (!old || (node.nodeValue !== old.th && node.nodeValue !== old.en)) {
      const th = node.nodeValue;
      originals.set(node, { th, en: translateText(th) });
    }
    const entry = originals.get(node);
    const desired = language === 'en' ? entry.en : entry.th;
    if (node.nodeValue !== desired) node.nodeValue = desired;
  }
  function updateAttributes(el) {
    if (el.closest('.contact-bar')) return;
    let entries = attrOriginals.get(el);
    if (!entries) { entries = {}; attrOriginals.set(el, entries); }
    attrs.forEach(attr => {
      if (!el.hasAttribute(attr)) return;
      const value = el.getAttribute(attr), old = entries[attr];
      if (!old || (value !== old.th && value !== old.en)) entries[attr] = { th: value, en: translateText(value) };
      const desired = language === 'en' ? entries[attr].en : entries[attr].th;
      if (value !== desired) el.setAttribute(attr, desired);
    });
  }
  function updateTree(root) {
    if (root.nodeType === Node.TEXT_NODE) { updateText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) updateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.nodeType === Node.TEXT_NODE) updateText(walker.currentNode);
      else updateAttributes(walker.currentNode);
    }
  }
  function applyLanguage(next) {
    language = next;
    document.documentElement.lang = next;
    updateTree(document.documentElement);
    const navLabels = { 'index.html': ['หน้าแรก', 'Home'], 'about.html': ['เกี่ยวกับร้าน', 'About'], 'services.html': ['บริการและราคา', 'Services & prices'], 'portfolio.html': ['ผลงาน', 'Portfolio'], 'gift-voucher.html': ['บัตรของขวัญ', 'Gift cards'], 'store.html': ['ผลิตภัณฑ์', 'Products'], 'line-oa.html': ['ติดต่อร้าน', 'Contact'] };
    document.querySelectorAll('.main-nav a').forEach(link => { const labels = navLabels[link.getAttribute('href')]; if (labels) link.textContent = labels[next === 'en' ? 1 : 0]; });
    document.querySelectorAll('.home-book-now, .header-book-now').forEach(link => { link.textContent = next === 'en' ? 'Book now' : 'จองคิว'; });
    document.dispatchEvent(new CustomEvent('my88-languagechange', { detail: { language: next } }));
  }
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('option:not([value])').forEach(option => { option.value = option.value; });
    document.querySelectorAll('[data-contact-lang]').forEach(button => button.addEventListener('click', () => applyLanguage(button.dataset.contactLang)));
    const observer = new MutationObserver(records => records.forEach(record => {
      if (record.type === 'characterData') updateText(record.target);
      else if (record.type === 'attributes') updateAttributes(record.target);
      else record.addedNodes.forEach(updateTree);
    }));
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: attrs });
    applyLanguage(language);
  });
})();
