// 🍃 Sổ Lá Thành Ngữ: mỗi NGÀY SINH TRƯỞNG (học thật) mở thêm một chiếc lá. Suy ra từ s.n nên không cần lưu thêm dữ liệu.
export const CHENGYU = Object.freeze([
    ['十年树木，百年树人', 'shí nián shù mù, bǎi nián shù rén', 'Mười năm trồng cây, trăm năm trồng người', 'Ten years to grow a tree, a hundred to raise a person'],
    ['千里之行，始于足下', 'qiān lǐ zhī xíng, shǐ yú zú xià', 'Đường ngàn dặm bắt đầu từ một bước chân', 'A journey of a thousand miles begins with a single step'],
    ['水滴石穿', 'shuǐ dī shí chuān', 'Nước chảy đá mòn', 'Dripping water wears through stone'],
    ['熟能生巧', 'shú néng shēng qiǎo', 'Quen tay hay việc', 'Practice makes perfect'],
    ['持之以恒', 'chí zhī yǐ héng', 'Kiên trì bền bỉ đến cùng', 'Persevere with constancy'],
    ['温故知新', 'wēn gù zhī xīn', 'Ôn cũ biết mới', 'Review the old and learn the new'],
    ['学无止境', 'xué wú zhǐ jìng', 'Sự học không có điểm dừng', 'Learning has no limit'],
    ['勤能补拙', 'qín néng bǔ zhuō', 'Cần cù bù thông minh', 'Diligence makes up for a lack of talent'],
    ['积少成多', 'jī shǎo chéng duō', 'Góp ít thành nhiều', 'Many littles make a lot'],
    ['锲而不舍', 'qiè ér bù shě', 'Đục mãi không buông, bền chí không bỏ', 'Keep carving and never give up'],
    ['有志者事竟成', 'yǒu zhì zhě shì jìng chéng', 'Có chí thì nên', 'Where there is a will, there is a way'],
    ['不耻下问', 'bù chǐ xià wèn', 'Không ngại hỏi người dưới mình', 'Not ashamed to ask those below you'],
    ['学以致用', 'xué yǐ zhì yòng', 'Học để đem ra dùng', 'Learn in order to apply'],
    ['举一反三', 'jǔ yī fǎn sān', 'Học một biết mười (suy ra từ một)', 'Infer three corners from one'],
    ['专心致志', 'zhuān xīn zhì zhì', 'Chuyên tâm dốc chí', 'Devote yourself wholeheartedly'],
    ['循序渐进', 'xún xù jiàn jìn', 'Tiến từng bước theo thứ tự', 'Advance step by step'],
    ['厚积薄发', 'hòu jī bó fā', 'Tích lũy dày, phát ra tinh', 'Accumulate deeply, release sparingly'],
    ['百折不挠', 'bǎi zhé bù náo', 'Trăm lần vấp không nản', 'Unbowed after a hundred setbacks'],
    ['精益求精', 'jīng yì qiú jīng', 'Đã giỏi còn muốn giỏi hơn', 'Keep improving on what is already good'],
    ['脚踏实地', 'jiǎo tà shí dì', 'Chân đạp đất, làm việc thực chất', 'Keep your feet on the ground'],
    ['开卷有益', 'kāi juàn yǒu yì', 'Mở sách ra là có ích', 'Opening a book is always rewarding'],
    ['业精于勤', 'yè jīng yú qín', 'Nghề giỏi là nhờ siêng', 'Mastery comes from diligence'],
    ['苦尽甘来', 'kǔ jìn gān lái', 'Khổ tận cam lai', 'When bitterness ends, sweetness comes'],
    ['日积月累', 'rì jī yuè lěi', 'Ngày tích tháng lũy', 'Built up day by day, month by month'],
    ['聚沙成塔', 'jù shā chéng tǎ', 'Góp cát thành tháp', 'Gather sand to build a tower'],
    ['磨杵成针', 'mó chǔ chéng zhēn', 'Có công mài sắt, có ngày nên kim', 'Grind an iron rod into a needle'],
    ['青出于蓝', 'qīng chū yú lán', 'Trò giỏi hơn thầy (xanh từ chàm mà ra)', 'The student surpasses the teacher'],
    ['教学相长', 'jiào xué xiāng zhǎng', 'Dạy và học cùng giúp nhau tiến', 'Teaching and learning improve each other'],
    ['知行合一', 'zhī xíng hé yī', 'Biết và làm đi đôi', 'Unite knowing and doing'],
    ['枝繁叶茂', 'zhī fán yè mào', 'Cành lá sum suê', 'Lush branches and leaves'],
    ['根深叶茂', 'gēn shēn yè mào', 'Rễ sâu lá tốt', 'Deep roots, flourishing leaves'],
].map(([zh, py, vi, en], i) => Object.freeze({ i, zh, py, vi, en })));

export const unlockedLeaves = (days) => Math.min(CHENGYU.length, Math.max(0, Math.floor(Number(days) || 0)));
/** Trời quanh cây theo giờ Việt Nam (chỉ để trang trí, không ảnh hưởng sinh trưởng). */
export const skyOf = (now = Date.now()) => {
    const h = new Date(now + 7 * 3600000).getUTCHours();
    return h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night';
};
