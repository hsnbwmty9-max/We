// استيراد مكتبة الذكاء الاصطناعي (أحدث إصدار مستقر وأسرع في الأداء)
import { removeBackground, preload } from 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm';

// حفظ رابط الصورة السابقة لتنظيف الذاكرة تلقائياً
let lastObjectUrl = null;

/**
 * 1. دالة التحميل المسبق (اختيارية): تُجهّز الذكاء الاصطناعي في الخلفية بمجرد فتح الموقع
 * حتى تصبح إزالة الخلفية شبه فورية عند اختيار الصورة
 */
export async function warmupAI() {
  try {
    await preload({
      model: 'isnet_quint8', // أصغر وأسرع نموذج (8-bit) بحجم ~10MB فقط ومناسب جداً للهواتف
      device: 'gpu'          // تفعيل تسريع كرت الشاشة (WebGPU) إن توفر في المتصفح
    });
  } catch (e) {
    // يتجاهل الخطأ بصمت وسيتم التحميل عند أول صورة
  }
}

/**
 * 2. دالة ضغط الصور العملاقة تلقائياً قبل المعالجة لزيادة السرعة ومنع تعليق الهاتف
 * تحافظ على الدقة العالية (حتى 1600 بكسل) وتمنع استهلاك الرام في صور الكاميرا 4K
 */
async function optimizeImageForAI(imageSource, maxDimension = 1600) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    const objectUrl = imageSource instanceof Blob ? URL.createObjectURL(imageSource) : imageSource;
    
    img.onload = () => {
      if (imageSource instanceof Blob) URL.revokeObjectURL(objectUrl);
      
      let { width, height } = img;
      // إذا كانت الصورة بحجم مناسب، نمررها مباشرة دون تعديل
      if (width <= maxDimension && height <= maxDimension) {
        resolve(imageSource);
        return;
      }

      // تصغير الأبعاد الضخمة مع الحفاظ على التناسب
      if (width > height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob((blob) => {
        resolve(blob || imageSource);
      }, 'image/jpeg', 0.92);
    };

    img.onerror = () => {
      if (imageSource instanceof Blob) URL.revokeObjectURL(objectUrl);
      resolve(imageSource);
    };

    img.src = objectUrl;
  });
}

/**
 * 3. الدالة الرئيسية لإزالة الخلفية بأقصى سرعة وأخف حجم
 * @param {File|Blob|string} imageSource - الصورة المرفوعة
 * @param {Function} onProgress - دالة متابعة التقدم (percent, stage)
 * @param {Object} options - خيارات إضافية { highQuality: boolean }
 * @returns {Promise<string>} - رابط الصورة الشفافة (PNG)
 */
export async function removeImageBackground(imageSource, onProgress = null, options = {}) {
  try {
    // تحرير ذاكرة الصورة السابقة لمنع ثقل المتصفح عند تعديل عدة صور متتالية
    if (lastObjectUrl) {
      URL.revokeObjectURL(lastObjectUrl);
      lastObjectUrl = null;
    }

    // تجهيز الصورة وضغط الأبعاد الضخمة جداً لسرعة فائقة على الجوال
    const optimizedSource = await optimizeImageForAI(imageSource, options.highQuality ? 2048 : 1600);

    // إعدادات الذكاء الاصطناعي المزدوجة (أخف حجم + تسريع الهاردوير)
    const config = {
      model: options.highQuality ? 'isnet_fp16' : 'isnet_quint8', // quint8 أخف بـ 4 أضعاف وأسرع بكثير
      device: 'gpu', // يستخدم معالج الرسوميات (WebGPU) تلقائياً ويسقط للـ CPU عند الحاجة
      output: {
        format: 'image/png',
        quality: 0.95
      },
      progress: (key, current, total) => {
        if (onProgress && total > 0) {
          const percent = Math.min(100, Math.round((current / total) * 100));
          // ترجمة المرحلة للواجهة
          const stage = key.includes('fetch') ? 'تحميل المحرك' : 'عزل الخلفية';
          onProgress(percent, stage);
        }
      }
    };

    // تنفيذ المعالجة
    const resultBlob = await removeBackground(optimizedSource, config);
    
    // إنشاء الرابط وحفظه
    lastObjectUrl = URL.createObjectURL(resultBlob);
    return lastObjectUrl;

  } catch (error) {
    console.error('حدث خطأ في محرك الذكاء الاصطناعي:', error);
    throw error;
  }
}
