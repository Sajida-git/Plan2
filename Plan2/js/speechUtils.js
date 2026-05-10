/**
 * 语音工具函数模块（Web版本）
 * 包含语音识别、翻译和语音合成功能
 * 使用 Web Speech API
 */

class SpeechUtils {
  constructor() {
    // 检查浏览器支持
    this.recognitionSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    this.synthesisSupported = 'speechSynthesis' in window;

    // 语音识别实例
    this.recognition = null;

    // 百度翻译API配置（用户需要填写）
    this.BAIDU_APP_ID = localStorage.getItem('baidu_app_id') || '';
    this.BAIDU_SECRET_KEY = localStorage.getItem('baidu_secret_key') || '';
  }

  /**
   * 检查浏览器支持情况
   * @returns {Object} 支持状态
   */
  checkSupport() {
    return {
      recognition: this.recognitionSupported,
      synthesis: this.synthesisSupported,
      supported: this.recognitionSupported && this.synthesisSupported
    };
  }

  /**
   * 获取语音识别实例
   * @param {string} lang - 识别语言: 'zh-CN'(国语) 或 'ug'(维语)
   * @returns {SpeechRecognition} 语音识别实例
   */
  getSpeechRecognition(lang = 'zh-CN') {
    if (!this.recognitionSupported) {
      throw new Error('浏览器不支持语音识别功能');
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();

    recognition.lang = lang === 'ug' ? 'ug' : 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    return recognition;
  }

  /**
   * 开始语音识别
   * @param {string} lang - 识别语言
   * @param {Object} callbacks - 回调函数
   * @returns {SpeechRecognition} 语音识别实例
   */
  startSpeechRecognition(lang = 'zh-CN', callbacks = {}) {
    const recognition = this.getSpeechRecognition(lang);

    recognition.onstart = () => {
      console.log('语音识别开始');
      if (callbacks.onStart) callbacks.onStart();
    };

    recognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (callbacks.onResult) {
        callbacks.onResult({
          interim: interimTranscript,
          final: finalTranscript,
          isFinal: event.results[event.results.length - 1].isFinal
        });
      }
    };

    recognition.onerror = (event) => {
      console.error('语音识别错误:', event.error);
      if (callbacks.onError) callbacks.onError(event.error);
    };

    recognition.onend = () => {
      console.log('语音识别结束');
      if (callbacks.onEnd) callbacks.onEnd();
    };

    try {
      recognition.start();
      this.recognition = recognition;
      return recognition;
    } catch (error) {
      console.error('启动语音识别失败:', error);
      if (callbacks.onError) callbacks.onError(error);
      return null;
    }
  }

  /**
   * 停止语音识别
   */
  stopSpeechRecognition() {
    if (this.recognition) {
      this.recognition.stop();
      this.recognition = null;
    }
  }

  /**
   * 翻译文本
   * @param {string} text - 待翻译文本
   * @param {string} from - 源语言: 'zh'(国语) 或 'ug'(维语)
   * @param {string} to - 目标语言: 'zh'(国语) 或 'ug'(维语)
   * @returns {Promise<string>} - 翻译后的文本
   */
  async translateText(text, from, to) {
    // 如果没有配置API密钥，使用模拟翻译
    if (!this.BAIDU_APP_ID || !this.BAIDU_SECRET_KEY) {
      console.warn('未配置百度翻译API，使用模拟翻译');
      return this.mockTranslate(text, from, to);
    }

    // 语言代码映射
    const langMap = {
      'zh': 'zh',
      'ug': 'ug'
    };

    try {
      // 1. 生成随机数和签名
      const salt = Date.now().toString();
      const signStr = this.BAIDU_APP_ID + text + salt + this.BAIDU_SECRET_KEY;
      const sign = await this.md5(signStr);

      // 2. 调用百度翻译API
      const params = new URLSearchParams({
        q: text,
        from: langMap[from] || 'auto',
        to: langMap[to] || 'auto',
        appid: this.BAIDU_APP_ID,
        salt: salt,
        sign: sign
      });

      const response = await fetch(`https://fanyi-api.baidu.com/api/trans/vip/translate?${params.toString()}`);
      const data = await response.json();

      if (data.trans_result && data.trans_result.length > 0) {
        return data.trans_result[0].dst;
      } else {
        throw new Error(data.error_msg || '翻译失败');
      }
    } catch (error) {
      console.error('翻译错误:', error);
      // 降级：返回原文
      return text;
    }
  }

  /**
   * 模拟翻译（当没有配置API时使用）
   * @param {string} text - 待翻译文本
   * @param {string} from - 源语言
   * @param {string} to - 目标语言
   * @returns {string} - 模拟的翻译结果
   */
  mockTranslate(text, from, to) {
    // 简单的模拟词典
    const mockDict = {
      '你好': 'ياخشىمۇسىز',
      '谢谢': 'رەھمەت',
      '再见': 'خوش',
      '是': 'ھەئە',
      '不是': 'ياق',
      '请问': 'سورىسام',
      '多少钱': 'قانچە پۇل',
      '在哪里': 'قەيەردە',
      '听不懂': 'چۈشەنمەيۋاتىمەن',
      '请说慢一点': 'ئاستا دەڭ'
    };

    if (from === 'zh' && to === 'ug') {
      return mockDict[text] || `[模拟翻译] ${text}`;
    } else if (from === 'ug' && to === 'zh') {
      // 反向查找
      for (const [zh, ug] of Object.entries(mockDict)) {
        if (ug === text) return zh;
      }
      return `[模拟翻译] ${text}`;
    }
    return text;
  }

  /**
   * MD5哈希计算
   * @param {string} text - 待哈希文本
   * @returns {Promise<string>} - MD5哈希值
   */
  async md5(text) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('MD5', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 语音合成（文字转语音）
   * @param {string} text - 要朗读的文字
   * @param {string} lang - 语言: 'zh-CN'(国语) 或 'ug'(维语)
   * @returns {Promise<void>}
   */
  async textToSpeech(text, lang = 'zh-CN') {
    if (!this.synthesisSupported) {
      throw new Error('浏览器不支持语音合成功能');
    }

    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'ug' ? 'ug' : 'zh-CN';
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      // 获取可用的声音
      const voices = window.speechSynthesis.getVoices();
      const targetVoice = voices.find(v => v.lang.includes(lang === 'ug' ? 'ug' : 'zh'));
      if (targetVoice) {
        utterance.voice = targetVoice;
      }

      utterance.onstart = () => {
        console.log('开始朗读:', text);
      };

      utterance.onend = () => {
        console.log('朗读结束');
        resolve();
      };

      utterance.onerror = (error) => {
        console.error('朗读错误:', error);
        reject(error);
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * 停止语音合成
   */
  stopSpeech() {
    if (this.synthesisSupported) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * 配置翻译API
   * @param {string} appId - 百度翻译APP ID
   * @param {string} secretKey - 百度翻译密钥
   */
  configureTranslation(appId, secretKey) {
    this.BAIDU_APP_ID = appId;
    this.BAIDU_SECRET_KEY = secretKey;
    localStorage.setItem('baidu_app_id', appId);
    localStorage.setItem('baidu_secret_key', secretKey);
  }
}

// 导出实例
const speechUtils = new SpeechUtils();
export default speechUtils;
