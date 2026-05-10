/**
 * 主应用逻辑
 * 维语 ↔ 国语 实时语音翻译 (Web版本)
 */

import ConversationController from './conversationController.js';
import speechUtils from './speechUtils.js';

// 全局状态
let conversationController = null;
let autoMode = true;
let currentModalCallback = null;

// 语言配置
const languages = [
  { id: 'zh', name: '🇨🇳 普通话', langCode: 'zh-CN' },
  { id: 'ug', name: '🇨🇳 维吾尔语', langCode: 'ug' }
];

/**
 * 初始化应用
 */
document.addEventListener('DOMContentLoaded', () => {
  initApp();
});

function initApp() {
  // 检查浏览器支持
  checkBrowserSupport();

  // 加载保存的语言设置
  loadLanguageSettings();

  // 预加载语音合成声音
  if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
  }

  // 添加键盘事件监听
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
}

/**
 * 检查浏览器支持
 */
function checkBrowserSupport() {
  const support = speechUtils.checkSupport();
  if (!support.supported) {
    document.getElementById('unsupportedBanner').style.display = 'block';
  }
}

/**
 * 加载保存的语言设置
 */
function loadLanguageSettings() {
  const settings = localStorage.getItem('languageSettings');
  if (settings) {
    try {
      const { userA, userB } = JSON.parse(settings);
      document.getElementById('userALang').value = userA;
      document.getElementById('userBLang').value = userB;
      updateCanStart();
    } catch (e) {
      console.error('加载语言设置失败:', e);
    }
  }
}

/**
 * 保存语言设置
 */
function saveLanguageSettings() {
  const settings = {
    userA: document.getElementById('userALang').value,
    userB: document.getElementById('userBLang').value
  };
  localStorage.setItem('languageSettings', JSON.stringify(settings));
}

/**
 * 更新开始按钮状态
 */
function updateCanStart() {
  const userALang = document.getElementById('userALang').value;
  const userBLang = document.getElementById('userBLang').value;
  const canStart = userALang !== userBLang;

  const startBtn = document.getElementById('startBtn');
  const hintText = document.getElementById('hintText');

  startBtn.disabled = !canStart;
  hintText.style.display = canStart ? 'none' : 'block';

  if (canStart) {
    saveLanguageSettings();
  }
}

/**
 * 交换用户语言
 */
function exchangeLanguages() {
  const userASelect = document.getElementById('userALang');
  const userBSelect = document.getElementById('userBLang');

  const temp = userASelect.value;
  userASelect.value = userBSelect.value;
  userBSelect.value = temp;

  updateCanStart();
}

/**
 * 开始对话
 */
function startConversation() {
  const userALang = document.getElementById('userALang').value;
  const userBLang = document.getElementById('userBLang').value;

  if (userALang === userBLang) {
    showModal('提示', '请为两位用户选择不同的语言');
    return;
  }

  // 初始化对话控制器
  initConversationController(userALang, userBLang);

  // 切换到对话页面
  showPage('conversationPage');

  // 如果是自动模式，自动开始
  if (autoMode && conversationController) {
    conversationController.enableAutoMode();
  }
}

/**
 * 初始化对话控制器
 */
function initConversationController(userALang, userBLang) {
  // 清理旧的控制器
  if (conversationController) {
    conversationController.destroy();
  }

  conversationController = new ConversationController({
    userAName: '用户A',
    userBName: '用户B',
    userALang: userALang,
    userBLang: userBLang,

    onStatusChange: handleStatusChange,
    onMessageReceived: handleNewMessage,
    onError: handleError
  });
}

/**
 * 处理状态变化
 */
function handleStatusChange(status) {
  const statusIcon = document.getElementById('statusIcon');
  const statusText = document.getElementById('statusText');
  const recordBtn = document.getElementById('recordBtn');

  switch (status.type) {
    case 'recording':
      if (status.status === 'start') {
        statusIcon.textContent = '🎤';
        statusText.textContent = '正在聆听...';
        recordBtn.classList.add('recording');
      } else {
        statusIcon.textContent = '⏳';
        statusText.textContent = '正在处理...';
        recordBtn.classList.remove('recording');
      }
      break;

    case 'recognizing':
      statusIcon.textContent = '✍️';
      const shortText = status.result.substring(0, 20) + (status.result.length > 20 ? '...' : '');
      statusText.textContent = `识别中: ${shortText}`;
      break;

    case 'translating':
      statusIcon.textContent = '🔄';
      statusText.textContent = '正在翻译...';
      break;

    case 'speaking':
      if (status.status === 'start') {
        statusIcon.textContent = '🔊';
        statusText.textContent = '正在朗读翻译...';
      } else {
        statusIcon.textContent = '';
        statusText.textContent = autoMode ? '自动监听中...' : '点击麦克风开始对话';
      }
      break;

    case 'error':
      statusIcon.textContent = '⚠️';
      statusText.textContent = status.message || '出错了';
      recordBtn.classList.remove('recording');
      setTimeout(() => {
        statusIcon.textContent = '';
        statusText.textContent = autoMode ? '自动监听中...' : '点击麦克风开始对话';
      }, 3000);
      break;
  }
}

/**
 * 处理新消息
 */
function handleNewMessage(message) {
  // 隐藏空状态
  document.getElementById('emptyState').style.display = 'none';

  // 添加到消息列表
  const messagesList = document.getElementById('messagesList');
  const messageEl = createMessageElement(message);
  messagesList.appendChild(messageEl);

  // 滚动到底部
  const container = document.getElementById('messagesContainer');
  container.scrollTop = container.scrollHeight;

  // 保存对话历史
  saveConversationHistory();
}

/**
 * 创建消息元素
 */
function createMessageElement(message) {
  const div = document.createElement('div');
  div.className = `message ${message.speaker.id === 'userA' ? 'user-a' : 'user-b'}`;
  div.id = `msg-${message.id}`;

  div.innerHTML = `
    <div class="message-avatar">${message.speaker.name.charAt(0)}</div>
    <div class="message-content">
      <div class="message-header">
        <span>${message.speaker.name}</span>
        <span style="margin: 0 5px;">•</span>
        <span>${message.timestamp}</span>
      </div>
      <div class="message-bubble">
        <div class="original-text">${escapeHtml(message.originalText)}</div>
        <div class="translation-divider"></div>
        <div class="translated-text">${escapeHtml(message.translatedText)}</div>
      </div>
      <div class="message-actions">
        <button class="message-action-btn" onclick="playMessageAudio(${message.id})">
          🔊 朗读
        </button>
      </div>
    </div>
  `;

  return div;
}

/**
 * HTML转义
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * 处理错误
 */
function handleError(error) {
  console.error('对话错误:', error);
  // 错误已在状态栏显示
}

/**
 * 开始录音
 */
function startRecording() {
  if (!conversationController) return;

  // 如果是自动模式，忽略手动触发
  if (autoMode) return;

  // 根据当前说话者选择语言
  const lang = conversationController.getExpectedLang();
  conversationController.startRecording(lang);
}

/**
 * 停止录音
 */
function stopRecording() {
  if (!conversationController) return;

  // 如果是自动模式，忽略手动触发
  if (autoMode) return;

  conversationController.stopRecording();
}

/**
 * 切换自动/手动模式
 */
function toggleAutoMode() {
  autoMode = !autoMode;

  const modeBtn = document.getElementById('autoModeBtn');
  const modeIcon = document.getElementById('modeIcon');
  const modeText = document.getElementById('modeText');
  const autoModeHint = document.getElementById('autoModeHint');
  const manualModeHint = document.getElementById('manualModeHint');
  const statusText = document.getElementById('statusText');

  if (autoMode) {
    modeBtn.classList.add('active');
    modeIcon.textContent = '🤖';
    modeText.textContent = '自动模式';
    autoModeHint.style.display = 'inline';
    manualModeHint.style.display = 'none';
    statusText.textContent = '自动监听中...';

    if (conversationController) {
      conversationController.enableAutoMode();
    }
  } else {
    modeBtn.classList.remove('active');
    modeIcon.textContent = '👆';
    modeText.textContent = '手动模式';
    autoModeHint.style.display = 'none';
    manualModeHint.style.display = 'inline';
    statusText.textContent = '点击麦克风开始对话';

    if (conversationController) {
      conversationController.disableAutoMode();
    }
  }
}

/**
 * 播放消息音频
 */
function playMessageAudio(messageId) {
  if (!conversationController) return;

  // 从DOM中找到消息数据
  const messageEl = document.getElementById(`msg-${messageId}`);
  if (!messageEl) return;

  const originalText = messageEl.querySelector('.original-text').textContent;
  const translatedText = messageEl.querySelector('.translated-text').textContent;
  const isUserA = messageEl.classList.contains('user-a');

  // 确定目标语言
  const userALang = document.getElementById('userALang').value;
  const userBLang = document.getElementById('userBLang').value;
  const targetLang = isUserA
    ? (userALang === 'zh' ? userBLang : userALang)
    : (userBLang === 'zh' ? userALang : userBLang);

  // 创建临时消息对象
  const message = {
    translatedText: translatedText,
    targetLang: targetLang
  };

  conversationController.playMessageAudio(message)
    .catch(err => {
      console.error('播放失败:', err);
      showModal('提示', '播放失败，请重试');
    });
}

/**
 * 清空消息
 */
function clearMessages() {
  showModal(
    '确认清空',
    '确定要清空所有对话记录吗？',
    () => {
      document.getElementById('messagesList').innerHTML = '';
      document.getElementById('emptyState').style.display = 'block';
      localStorage.removeItem('conversationHistory');
    }
  );
}

/**
 * 切换语言
 */
function switchLanguage() {
  showModal(
    '切换语言',
    '确定要交换两位用户的语言设置吗？',
    () => {
      if (conversationController) {
        conversationController.exchangeLanguages();
      }

      // 交换UI显示
      const userASelect = document.getElementById('userALang');
      const userBSelect = document.getElementById('userBLang');
      const temp = userASelect.value;
      userASelect.value = userBSelect.value;
      userBSelect.value = temp;
      saveLanguageSettings();
    }
  );
}

/**
 * 保存对话历史
 */
function saveConversationHistory() {
  const messagesList = document.getElementById('messagesList');
  const messages = [];

  messagesList.querySelectorAll('.message').forEach(msgEl => {
    const isUserA = msgEl.classList.contains('user-a');
    messages.push({
      speaker: isUserA ? 'userA' : 'userB',
      originalText: msgEl.querySelector('.original-text').textContent,
      translatedText: msgEl.querySelector('.translated-text').textContent,
      timestamp: msgEl.querySelector('.message-header span:last-child').textContent
    });
  });

  // 只保存最近50条
  localStorage.setItem('conversationHistory', JSON.stringify(messages.slice(-50)));
}

/**
 * 加载对话历史
 */
function loadConversationHistory() {
  const history = localStorage.getItem('conversationHistory');
  if (history) {
    try {
      const messages = JSON.parse(history);
      if (messages.length > 0) {
        document.getElementById('emptyState').style.display = 'none';
        const messagesList = document.getElementById('messagesList');

        messages.forEach(msg => {
          const userALang = document.getElementById('userALang').value;
          const userBLang = document.getElementById('userBLang').value;

          const message = {
            id: Date.now() + Math.random(),
            speaker: {
              id: msg.speaker,
              name: msg.speaker === 'userA' ? '用户A' : '用户B'
            },
            originalText: msg.originalText,
            translatedText: msg.translatedText,
            timestamp: msg.timestamp
          };

          const messageEl = createMessageElement(message);
          messagesList.appendChild(messageEl);
        });
      }
    } catch (e) {
      console.error('加载对话历史失败:', e);
    }
  }
}

/**
 * 页面切换
 */
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById(pageId).classList.add('active');

  // 如果是对话页面，加载历史记录
  if (pageId === 'conversationPage') {
    loadConversationHistory();
  }
}

/**
 * 返回首页
 */
function goBack() {
  // 停止所有语音活动
  if (conversationController) {
    conversationController.destroy();
  }
  speechUtils.stopSpeech();

  showPage('homePage');
}

/**
 * 显示使用方法
 */
function showHowItWorks() {
  document.getElementById('guideModal').classList.add('active');
}

/**
 * 关闭使用指南
 */
function closeGuide(event) {
  if (!event || event.target.id === 'guideModal') {
    document.getElementById('guideModal').classList.remove('active');
  }
}

/**
 * 显示模态框
 */
function showModal(title, content, callback) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalContent').textContent = content;
  document.getElementById('modalOverlay').classList.add('active');
  currentModalCallback = callback;
}

/**
 * 关闭模态框
 */
function closeModal(event) {
  if (!event || event.target.id === 'modalOverlay') {
    document.getElementById('modalOverlay').classList.remove('active');
    currentModalCallback = null;
  }
}

/**
 * 确认模态框
 */
function confirmModal() {
  if (currentModalCallback) {
    currentModalCallback();
  }
  closeModal();
}

/**
 * 键盘事件处理（空格键录音）
 */
function handleKeyDown(event) {
  if (event.code === 'Space' && !event.repeat) {
    const conversationPage = document.getElementById('conversationPage');
    if (conversationPage.classList.contains('active') && !autoMode) {
      event.preventDefault();
      startRecording();
    }
  }
}

function handleKeyUp(event) {
  if (event.code === 'Space') {
    const conversationPage = document.getElementById('conversationPage');
    if (conversationPage.classList.contains('active') && !autoMode) {
      event.preventDefault();
      stopRecording();
    }
  }
}

// 将函数暴露到全局（供HTML内联事件调用）
window.updateCanStart = updateCanStart;
window.exchangeLanguages = exchangeLanguages;
window.startConversation = startConversation;
window.goBack = goBack;
window.showHowItWorks = showHowItWorks;
window.closeGuide = closeGuide;
window.startRecording = startRecording;
window.stopRecording = stopRecording;
window.toggleAutoMode = toggleAutoMode;
window.playMessageAudio = playMessageAudio;
window.clearMessages = clearMessages;
window.switchLanguage = switchLanguage;
window.showModal = showModal;
window.closeModal = closeModal;
window.confirmModal = confirmModal;
