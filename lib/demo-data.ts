export const customers = [
  {id:'CUS-001',name:'สมชาย',channel:'Facebook',last:'อยากทำตัวอักษรไฟหน้าร้านครับ',jobs:1,status:'กำลังเก็บข้อมูล'},
  {id:'CUS-002',name:'ร้านกาแฟ ABC',channel:'Facebook',last:'ส่งรูปหน้างานมาแล้วครับ',jobs:1,status:'พร้อมให้แอดมินตรวจ'},
  {id:'CUS-003',name:'คุณมิน',channel:'Facebook',last:'ป้ายแบบนี้ทำได้ไหมคะ',jobs:0,status:'แชทใหม่'},
];
export const jobs = [
  {id:'JOB-1021',customer:'สมชาย',type:'ตัวอักษรไฟออกหลัง',status:'collecting',progress:55,missing:['รูปหน้างาน','Logo','ความสูงติดตั้ง']},
  {id:'JOB-1022',customer:'ร้านกาแฟ ABC',type:'กล่องไฟ',status:'admin_review',progress:90,missing:['วัสดุให้แอดมินแนะนำ']},
];
export const conversations = [
  {id:'CON-001',customer:'สมชาย',status:'open',ai:true,preview:'อยากทำตัวอักษรไฟหน้าร้านครับ',time:'12:41'},
  {id:'CON-002',customer:'ร้านกาแฟ ABC',status:'needs_admin',ai:false,preview:'ส่งรูปหน้างานมาแล้วครับ',time:'11:58'},
  {id:'CON-003',customer:'คุณมิน',status:'open',ai:true,preview:'ป้ายแบบนี้ทำได้ไหมคะ',time:'10:32'},
];
