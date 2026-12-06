// Danh mục ngoại hình, vật phẩm, nâng cấp và giá cửa hàng; dữ liệu gốc giữ nguyên.
export const SKINS = {
  orange:{b1:'#ffab52',b2:'#ee5f1c',belly:'#fff3dc',snout:'#ffd9a8',leg:'#8a3d14',leg2:'#c2501a',ear:'#e8591a',earIn:'#3b1b0e',tail1:'#ff9a3d',tail2:'#e8591a',tip:'#fff7e8'},
  arctic:{b1:'#f4fbff',b2:'#b4d3ec',belly:'#ffffff',snout:'#e6f2fb',leg:'#7b9bb8',leg2:'#9db8d0',ear:'#cfe4f5',earIn:'#5a7491',tail1:'#eaf6ff',tail2:'#a9cae6',tip:'#5ec2f2'},
  shadow:{b1:'#8a66d6',b2:'#3b2470',belly:'#d9ccff',snout:'#e9ddff',leg:'#271848',leg2:'#4a2f8a',ear:'#5a3aa3',earIn:'#1b0f33',tail1:'#8a64d8',tail2:'#3b2470',tip:'#f0abfc'},
  golden:{b1:'#ffe27a',b2:'#e0a312',belly:'#fff8dc',snout:'#fff0b8',leg:'#8a5a08',leg2:'#c08a12',ear:'#f2b81c',earIn:'#5a3a05',tail1:'#ffd54a',tail2:'#d99a0a',tip:'#ffffff'}
};
SKINS.sakura={b1:'#ffc2dc',b2:'#e86aa6',belly:'#fff0f7',snout:'#ffe0ee',leg:'#8f3a63',leg2:'#c2578a',ear:'#e0599a',earIn:'#4a1a33',tail1:'#ffb3d4',tail2:'#e0599a',tip:'#ffffff'};
SKINS.forest={b1:'#8fdc7a',b2:'#2f8f4e',belly:'#efffd9',snout:'#d6f5b8',leg:'#1f5a30',leg2:'#2f7a43',ear:'#2f8f4e',earIn:'#143a20',tail1:'#7ad06a',tail2:'#2a7a42',tip:'#fff7a8'};
SKINS.cyber={b1:'#67e8f9',b2:'#7c3aed',belly:'#e0fbff',snout:'#c7f4ff',leg:'#3b1d8a',leg2:'#0ea5c9',ear:'#a855f7',earIn:'#1e1b4b',tail1:'#22d3ee',tail2:'#c026d3',tip:'#fef08a'};
export const CATS = [
  {id:'skin',name:'Bộ lông',icon:'🦊',items:[
    {id:'orange',n:'Cáo Lửa',p:0,d:'Bộ lông mặc định.'},{id:'arctic',n:'Cáo Tuyết',p:150,d:'Lông trắng xanh mát lạnh.'},
    {id:'shadow',n:'Cáo Bóng Đêm',p:300,d:'Lông tím huyền bí.'},{id:'golden',n:'Cáo Hoàng Kim',p:600,d:'Lấp lánh như vàng ròng.'},{id:'forest',n:'Cáo Rừng Xanh',p:250,d:'Hòa mình vào cây lá.'},{id:'sakura',n:'Cáo Anh Đào',p:350,d:'Lông hồng như cánh hoa.'},{id:'cyber',n:'Cáo Neon',p:700,d:'Phong cách tương lai.'}]},
  {id:'hat',name:'Mũ',icon:'🎩',items:[
    {id:'none',n:'Không đội',p:0,d:''},{id:'goggles',n:'Kính phi công',p:120,d:'Kính cyan ngầu lòi.'},
    {id:'wizard',n:'Mũ phù thủy',p:250,d:'Chóp mũ lắc lư theo gió.'},{id:'crown',n:'Vương miện',p:400,d:'Dành cho vua đường đua.'},{id:'party',n:'Mũ sinh nhật',p:100,d:'Tiệc tưng bừng mỗi ván.'},{id:'headband',n:'Băng đô ninja',p:140,d:'Dải đỏ bay phấp phới.'},{id:'cowboy',n:'Mũ cao bồi',p:180,d:'Miền Tây hoang dã.'},{id:'halo',n:'Vòng hào quang',p:300,d:'Vòng sáng lơ lửng.'}]},
  {id:'cape',name:'Lưng',icon:'🧣',items:[
    {id:'none',n:'Không mang',p:0,d:''},{id:'cape',n:'Áo choàng đỏ',p:200,d:'Tung bay phần phật.'},{id:'wings',n:'Cánh thiên thần',p:450,d:'Đập cánh khi nhảy.'},{id:'butterfly',n:'Cánh bướm',p:350,d:'Cánh hồng tím rực rỡ.'},{id:'jet',n:'Ba lô phản lực',p:400,d:'Phụt lửa sau lưng.'}]},
  {id:'trail',name:'Hiệu ứng',icon:'✨',items:[
    {id:'none',n:'Không có',p:0,d:''},{id:'sparkle',n:'Tia lấp lánh',p:100,d:'Bụi sao theo sau bước chạy.'},
    {id:'flame',n:'Vệt lửa',p:250,d:'Ngọn lửa bùng sau lưng.'},{id:'rainbow',n:'Cầu vồng',p:500,d:'Dải cầu vồng 5 màu.'},{id:'leaf',n:'Lá rơi',p:150,d:'Lá xanh vàng bay theo.'},{id:'bubble',n:'Bong bóng',p:200,d:'Bong bóng nổi lên.'},{id:'galaxy',n:'Ngân hà',p:450,d:'Bụi sao tím xanh.'}]},
  {id:'frame',name:'Khung game',icon:'🖼️',items:[{id:'none',n:'Không khung',p:0,d:''},{id:'wood',n:'Khung gỗ',p:150,d:'Viền gỗ mộc có đinh tán.'},{id:'ice',n:'Khung băng',p:250,d:'Nhũ băng rủ quanh màn hình.'},{id:'flower',n:'Khung hoa',p:250,d:'Vòng hoa nở quanh màn hình.'},{id:'neon',n:'Khung neon',p:300,d:'Viền neon đổi màu.'},{id:'gold',n:'Khung vàng',p:450,d:'Viền vàng khảm ngọc.'},{id:'rainbow',n:'Khung cầu vồng',p:600,d:'Viền cầu vồng chuyển động.'},{id:'pixel',n:'Khung pixel',p:350,d:'Viền ô vuông phong cách retro.'},{id:'stars',n:'Khung sao đêm',p:400,d:'Viền tím thẫm có sao lấp lánh.'},{id:'candy',n:'Khung kẹo ngọt',p:300,d:'Viền sọc đỏ trắng như cây kẹo.'}]},
  {id:'cub',name:'Trang trí con',icon:'🐾',items:[{id:'none',n:'Không trang trí',p:0,d:''},{id:'bow',n:'Nơ hồng',p:80,d:'Mỗi chú cáo con thắt một chiếc nơ.'},{id:'flower',n:'Hoa cài tai',p:100,d:'Đóa hoa nhỏ xinh bên tai.'},{id:'party',n:'Mũ sinh nhật',p:100,d:'Cả đàn con dự tiệc.'},{id:'headband',n:'Băng đô ninja',p:120,d:'Đàn con nhí nhảnh như ninja.'},{id:'goggles',n:'Kính phi công',p:120,d:'Kính cyan cho cả đàn.'},{id:'cowboy',n:'Mũ cao bồi',p:150,d:'Đàn cáo con miền Tây.'},{id:'cape',n:'Áo choàng',p:150,d:'Siêu anh hùng nhí.'},{id:'wizard',n:'Mũ phù thủy',p:220,d:'Đàn con học việc phép thuật.'},{id:'butterfly',n:'Cánh bướm',p:250,d:'Cánh hồng tím cho đàn con.'},{id:'halo',n:'Vòng hào quang',p:300,d:'Thiên thần nhỏ.'},{id:'crown',n:'Vương miện',p:350,d:'Hoàng tử, công chúa cáo.'},{id:'wings',n:'Cánh thiên thần',p:350,d:'Đàn con vỗ cánh khi nhảy.'}]},
  {id:'up',name:'Nâng cấp',icon:'⚡',items:[
    {id:'shield',n:'Khiên bảo vệ',prices:[200,500],d:'Mỗi lượt chơi bắt đầu với sẵn N khiên, mỗi khiên chặn 1 va chạm.'},
    
    {id:'dj',n:'Nhảy đôi',prices:[400],d:'Nhảy thêm một lần khi đang ở trên không. Cần để vượt Cổ thụ khổng lồ.'},{id:'purse',n:'Túi tiền',prices:[300,700,1200],d:'Mỗi cấp +12% cơ hội nhặt xu được gấp đôi.'},{id:'dshield',n:'Bảo vệ +',prices:[150,300,500,800,1200],d:'Mỗi cấp +2 giây hiệu lực vật phẩm Bảo vệ (mặc định 6s, tối đa 16s).'},{id:'dmagnet',n:'Nam châm +',prices:[150,300,500,800,1200],d:'Mỗi cấp +2 giây hiệu lực vật phẩm Nam châm (mặc định 8s, tối đa 18s).'},{id:'dx2',n:'Nhân đôi xu +',prices:[150,300,500,800,1200],d:'Mỗi cấp +2 giây hiệu lực vật phẩm Nhân đôi xu (mặc định 10s, tối đa 20s).'},{id:'cubgold',n:'Đàn con tha vàng',prices:[300,600,1000,1600,2500],d:'Cáo con (nở từ quả trứng mốc 1500 điểm, chỉ nhặt 1 lần) chạy theo mẹ và thỉnh thoảng tha quà về theo xác suất. Cấp 1 = 2 xu (tỉ lệ thấp), cấp 2 = 5, cấp 3 = 10, cấp 4 = 20, cấp 5 = 40 và có cơ hội hiếm tha về x100 xu! Tỉ lệ tăng dần theo cấp; đôi khi bé tha cả vật phẩm.'},{id:'dslow',n:'Làm chậm +',prices:[150,300,500,800,1200],d:'Mỗi cấp +2 giây hiệu lực vật phẩm Làm chậm (mặc định 5s, tối đa 15s).'}]},
  {id:'charm',name:'Bùa',icon:'🧿',items:[
    {id:'revive',n:'Bùa hồi sinh',p:150,d:'Dùng 1 lần mỗi ván: khi va chạm sẽ hồi sinh ngay tại chỗ, bất tử 2 giây. Tự dùng ở ván mới, mua tối đa 3.'},
    {id:'boost',n:'Bùa tốc độ',p:100,d:'Đầu ván lao nhanh 5 giây, miễn nhiễm và húc vỡ mọi chướng ngại. Tự dùng ở ván mới, mua tối đa 3.'},{id:'gold',n:'Bùa Hoàng Kim',p:120,d:'Đầu ván nhân đôi xu trong 15 giây. Tự dùng ở ván mới, mua tối đa 3.'}]},
  {id:'pu',name:'Vật phẩm',icon:'🎁',info:true,items:[
    {id:'shield',n:'Bảo vệ',d:'Miễn nhiễm va chạm và đập vỡ mọi chướng ngại cản đường trong 6 giây.'},
    
    {id:'magnet',n:'Nam châm',d:'Hút xu bay về phía chú cáo trong 8 giây.'},
    {id:'x2',n:'Nhân đôi xu',d:'Mọi xu nhặt được trong 10 giây đều nhân đôi.'},
    {id:'slow',n:'Làm chậm',d:'Thế giới chậm lại gần một nửa trong 5 giây, dễ né hơn. Chỉ xuất hiện khi chạy nhanh (tốc độ ≥ 580).'}]}
];
