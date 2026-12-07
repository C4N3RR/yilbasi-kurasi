import { jsPDF } from 'jspdf';
import { questions } from './questions.js';

export async function downloadProfile(member) {
  const response = await fetch(import.meta.env.BASE_URL + 'pdf-font.ttf');
  if (!response.ok) throw new Error('PDF yazı tipi yüklenemedi.');
  const data = new Uint8Array(await response.arrayBuffer());
  let encoded = '';
  for (let offset = 0; offset < data.length; offset += 8192) {
    encoded += String.fromCharCode(...data.subarray(offset, offset + 8192));
  }
  const pdf = new jsPDF();
  pdf.addFileToVFS('DejaVuSans.ttf', btoa(encoded));
  pdf.addFont('DejaVuSans.ttf', 'Gift', 'normal');
  pdf.setFont('Gift');
  pdf.setFillColor('#0b2921');
  pdf.rect(0, 0, 210, 57, 'F');
  pdf.setTextColor('#f7e9cf');
  pdf.setFontSize(11);
  pdf.text('GİZLİ NOEL BABA  /  HEDİYE REHBERİ', 18, 20);
  pdf.setFontSize(21);
  pdf.text(pdf.splitTextToSize(member.name, 174), 18, 36);
  let y = 73;
  questions.forEach(([, question, answers], index) => {
    pdf.setFontSize(11);
    const questionLines = pdf.splitTextToSize(question, 174);
    const answerLines = pdf.splitTextToSize(answers[member.answers[index]], 174);
    if (y + (questionLines.length + answerLines.length) * 5 > 275) {
      pdf.addPage();
      y = 20;
    }
    pdf.setTextColor('#8c3c34');
    pdf.text(questionLines, 18, y);
    y += questionLines.length * 5;
    pdf.setTextColor('#0b2921');
    pdf.text(answerLines, 18, y);
    y += answerLines.length * 5 + 9;
  });
  pdf.save(`hediye-rehberi-${member.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'katilimci'}.pdf`);
}
