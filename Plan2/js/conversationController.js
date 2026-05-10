/**
 * 对话控制器模块（Web版本）
 * 管理双向对话流程，自动检测语言并切换翻译方向
 */

import speechUtils from './speechUtils.js';

class ConversationController {
  constructor(options = {}) {
    // 用户配置
    this.userA = {
      id: 'userA',
      name: options.userAName || '用户A',
      speaks: options.userALang || 'zh', // 'zh' 或 'ug'
      avatar: options.userAAvatar || null
    };

    this.userB = {
      id: 'userB',
      name: options.userBName || '用户B',
      speaks: options.userBLang || 'ug',
      avatar: options.userBAvatar || null
    };

    // 当前说话者
    this.currentSpeaker = null;

    // 状态回调
    this.onStatusChange = options.onStatusChange || (() => {});
    this.onMessageReceived = options.onMessageReceived || (() => {});
    this.onError = options.onError || (() => {});

    // 自动模式
    this.autoMode = false;

    // 录音状态
    this.isRecording = false;
    this.silenceTimer = null;

    // 识别结果
    this.recognitionResult = '';
    this.interimResult = '';
  }

  /**
   * 开始录音
   * @param {string} lang - 预期识别语言
   */
  startRecording(lang = 'zh-CN') {
    if (this.isRecording) {
      return;
    }

    this.recognitionResult = '';
    this.interimResult = '';

    this.onStatusChange({ type: 'recording', status: 'start' });

    const recognition = speechUtils.startSpeechRecognition(lang, {
      onStart: () => {
        this.isRecording = true;
      },
      onResult: (result) => {
        this.interimResult = result.interim;
        if (result.final) {
          this.recognitionResult += result.final;
        }
        this.onStatusChange({
          type: 'recognizing',
          result: this.interimResult || this.recognitionResult,
          isFinal: result.isFinal
        });
      },
      onEnd: () => {
        this.isRecording = false;
        this.onStatusChange({ type: 'recording', status: 'stop' });
        if (this.recognitionResult.trim()) {
          this.processSpeech(this.recognitionResult);
        } else {
          this.onStatusChange({ type: 'error', message: '未能识别到语音，请重试' });
        }
      },
      onError: (error) => {
        this.isRecording = false;
        console.error('语音识别错误:', error);
        this.onStatusChange({ type: 'error', message: '语音识别出错: ' + error });
        this.onError(error);
      }
    });

    if (!recognition) {
      this.onError(new Error('无法启动语音识别'));
    }
  }

  /**
   * 停止录音
   */
  stopRecording() {
    speechUtils.stopSpeechRecognition();
  }

  /**
   * 处理识别到的语音
   * @param {string} text - 识别到的文字
   */
  async processSpeech(text) {
    try {
      // 1. 检测语言
      const detectedLang = this.detectLanguage(text);

      // 2. 确定说话者和翻译方向
      let speaker, listener, sourceLang, targetLang;

      if (detectedLang === 'zh') {
        speaker = this.userA.speaks === 'zh' ? this.userA : this.userB;
        listener = this.userA.speaks === 'zh' ? this.userB : this.userA;
        sourceLang = 'zh';
        targetLang = listener.speaks;
      } else {
        speaker = this.userA.speaks === 'ug' ? this.userA : this.userB;
        listener = this.userA.speaks === 'ug' ? this.userB : this.userA;
        sourceLang = 'ug';
        targetLang = listener.speaks;
      }

      // 更新当前说话者
      this.currentSpeaker = speaker.id;

      // 3. 翻译
      this.onStatusChange({ type: 'translating' });
      const translatedText = await speechUtils.translateText(text, sourceLang, targetLang);

      // 4. 构建消息对象
      const message = {
        id: Date.now(),
        speaker: speaker,
        listener: listener,
        originalText: text,
        translatedText: translatedText,
        sourceLang: sourceLang,
        targetLang: targetLang,
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      };

      // 5. 语音合成朗读
      await this.speakTranslation(translatedText, targetLang);

      // 6. 通知收到消息
      this.onMessageReceived(message);

      // 7. 如果是自动模式，继续监听
      if (this.autoMode) {
        setTimeout(() => {
          this.startAutoListening();
        }, 1000);
      }

    } catch (error) {
      console.error('处理语音失败:', error);
      this.onStatusChange({ type: 'error', message: error.message || '处理失败' });
      this.onError(error);
    }
  }

  /**
   * 检测语言类型
   * @param {string} text - 待检测文本
   * @returns {string} - 'zh' 或 'ug'
   */
  detectLanguage(text) {
    // 检测是否包含维吾尔语字符
    // 维吾尔语使用阿拉伯字母，Unicode范围：U+0600 - U+06FF
    const ugRegex = /[\u0600-\u06FF]/;

    if (ugRegex.test(text)) {
      return 'ug';
    }
    return 'zh';
  }

  /**
   * 朗读翻译结果
   * @param {string} text - 要朗读的文字
   * @param {string} lang - 语言代码
   */
  async speakTranslation(text, lang) {
    const langCode = lang === 'ug' ? 'ug' : 'zh-CN';
    this.onStatusChange({ type: 'speaking', status: 'start', lang: lang });
    try {
      await speechUtils.textToSpeech(text, langCode);
      this.onStatusChange({ type: 'speaking', status: 'completed' });
    } catch (error) {
      console.error('朗读失败:', error);
      this.onStatusChange({ type: 'speaking', status: 'error' });
    }
  }

  /**
   * 获取预期的语言
   */
  getExpectedLang() {
    // 如果没有记录，默认使用国语
    if (!this.currentSpeaker) {
      return 'zh-CN';
    }
    // 交替检测两种语言
    return this.currentSpeaker === 'userA' ? 'ug' : 'zh-CN';
  }

  /**
   * 开启自动模式
   */
  enableAutoMode() {
    this.autoMode = true;
    this.startAutoListening();
  }

  /**
   * 开始自动监听
   */
  startAutoListening() {
    if (!this.autoMode) return;

    const lang = this.getExpectedLang();
    this.startRecording(lang);

    // 设置自动停止定时器（5秒后）
    this.silenceTimer = setTimeout(() => {
      if (this.isRecording) {
        this.stopRecording();
      }
    }, 5000);
  }

  /**
   * 停止自动模式
   */
  disableAutoMode() {
    this.autoMode = false;
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
    }
    this.stopRecording();
  }

  /**
   * 切换自动/手动模式
   * @returns {boolean} 新的模式状态
   */
  toggleAutoMode() {
    if (this.autoMode) {
      this.disableAutoMode();
    } else {
      this.enableAutoMode();
    }
    return this.autoMode;
  }

  /**
   * 销毁控制器
   */
  destroy() {
    this.disableAutoMode();
    this.stopRecording();
    speechUtils.stopSpeech();
  }

  /**
   * 播放消息的翻译语音
   * @param {Object} message - 消息对象
   */
  async playMessageAudio(message) {
    if (message && message.translatedText) {
      const langCode = message.targetLang === 'ug' ? 'ug' : 'zh-CN';
      try {
        await speechUtils.textToSpeech(message.translatedText, langCode);
      } catch (error) {
        console.error('播放失败:', error);
        throw error;
      }
    }
  }

  /**
   * 交换用户语言设置
   */
  exchangeLanguages() {
    const temp = this.userA.speaks;
    this.userA.speaks = this.userB.speaks;
    this.userB.speaks = temp;
  }
}

export default ConversationController;
