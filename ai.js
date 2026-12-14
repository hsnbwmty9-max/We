// استيراد مكتبة الذكاء الاصطناعي لإزالة الخلفية مباشرة من المتصفح
import { removeBackground } from 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.4.5/+esm';

/**
 * دالة إزالة الخلفية من الصورة
 * @param {File|Blob|string} imageSource - ملف الصورة المرفوع أو رابطها
 * @param {Function} onProgress - دالة اختيارية لمتابعة نسبة التقدم
 * @returns {Promise<string>} - رابط الصورة الجديدة بدون خلفية (بصيغة PNG شفافة)
 */
export async function removeImageBackground(imageSource, onProgress = null) {
  try {
    // إعدادات الذكاء الاصطناعي لتحقيق أفضل توازن بين السرعة والدقة
    const config = {
      model: 'isnet_fp16', // نموذج سريع وخفيف ومناسب للهواتف
      output: {
        format: 'image/png',
        quality: 0.9
      },
      progress: (key, current, total) => {
        if (onProgress && total > 0) {
          const percent = Math.round((current / total) * 100);
          onProgress(percent, key);
        }
      }
    };

    // بدء المعالجة وإرجاع النتيجة كـ Blob
    const resultBlob = await removeBackground(imageSource, config);
    
    // تحويل النتيجة إلى رابط قابل للعرض والتحميل في الموقع
    const resultUrl = URL.createObjectURL(resultBlob);
    return resultUrl;

  } catch (error) {
    console.error('حدث خطأ أثناء إزالة الخلفية:', error);
    throw error;
  }
}
