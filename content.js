// ChatGPT Filter v5.1 - פשוט וטוב (ENHANCED)
(function() {
  'use strict';
1
  const DEBUG = false; // Set to true for debugging

  let state = {
    filterMode: 'all',
    selectionMode: false,
    hiddenMessageIds: new Set(),
    selectedMessages: new Set()
  };

  // DOM element cache
  const domCache = {
    get: function(id) {
      if (!this[id]) {
        this[id] = document.getElementById(id);
      }
      return this[id];
    },
    clear: function() {
      for (let key in this) {
        if (key !== 'get' && key !== 'clear') {
          delete this[key];
        }
      }
    }
  };

  // Cache for messages
  let messagesCache = null;
  let cacheTimestamp = 0;
  const CACHE_TTL = 500; // milliseconds

  function init() {
    if (DEBUG) console.log('Filter v5.1 Enhanced: Starting with improved stability...');

    waitForChatGPT(() => {
      injectUI();
      loadHidden();
      observeChanges();
      if (DEBUG) console.log('Filter v5.1 Enhanced: Ready with enhanced selectors and error handling!');
    });
  }

  // Wait for ChatGPT to be ready
  function waitForChatGPT(callback, maxAttempts = 50) {
    let attempts = 0;
    
    const check = setInterval(() => {
      const chatExists = getConversationTurns().length > 0;
      
      if (chatExists || attempts >= maxAttempts) {
        clearInterval(check);
        if (chatExists) {
          callback();
        } else {
          if (DEBUG) console.warn('Filter v5.1: ChatGPT not found, retrying in 2s...');
          setTimeout(() => waitForChatGPT(callback, maxAttempts), 2000);
        }
      }
      
      attempts++;
    }, 200);
  }

  // Get conversation turns with multiple fallback selectors
  function getConversationTurns() {
    // Try multiple selectors in order of reliability
    const selectors = [
      '[data-testid^="conversation-turn"]',
      '[class*="group"]:has([data-message-author-role])',
      '[class*="conversation-turn"]',
      '[class*="message"]:has([data-message-author-role])',
      'div[class*="group"]:has(div[class*="markdown"])',
      'div[class*="group"]:has(div[class*="prose"])'
    ];
    
    for (const selector of selectors) {
      try {
        const turns = document.querySelectorAll(selector);
        if (turns.length > 0) {
          if (DEBUG) console.log(`Filter v5.1: Found ${turns.length} messages with selector: ${selector}`);
          return turns;
        }
      } catch (e) {
        if (DEBUG) console.warn(`Filter v5.1: Selector failed: ${selector}`, e);
      }
    }
    
    if (DEBUG) console.warn('Filter v5.1: No conversation turns found with any selector');
    return [];
  }

  function injectUI() {
    if (document.getElementById('filter-v5')) return;

    const container = document.createElement('div');
    container.id = 'filter-v5';
    container.innerHTML = `
      <button class="filter-btn" id="filter-btn">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>
        </svg>
        ${state.hiddenMessageIds.size > 0 ? `<span class="badge">${state.hiddenMessageIds.size}</span>` : ''}
      </button>
      
      <div class="dropdown" id="dropdown" style="display:none">
        <div class="item ${state.filterMode === 'all' ? 'active' : ''}" data-action="all">
          הצג הכל ${state.filterMode === 'all' ? '✓' : ''}
        </div>
        <div class="item ${state.filterMode === 'user' ? 'active' : ''}" data-action="user">
          ההודעות שלי ${state.filterMode === 'user' ? '✓' : ''}
        </div>
        <div class="item ${state.filterMode === 'ai' ? 'active' : ''}" data-action="ai">
          תשובות AI ${state.filterMode === 'ai' ? '✓' : ''}
        </div>
        <div class="divider"></div>
        <div class="item" data-action="select">בחר להסתרה</div>
        ${state.hiddenMessageIds.size > 0 ? '<div class="item restore" data-action="restore">שחזר הכל</div>' : ''}
      </div>
      
      <div class="side-panel" id="side-panel" style="display:none">
        <div class="panel-count" id="panel-count">בחר הודעות</div>
        <button class="panel-btn hide-btn" id="hide-btn" disabled>הסתר</button>
        <button class="panel-btn cancel-btn" id="cancel-btn">ביטול</button>
      </div>
    `;

    document.body.appendChild(container);
    setupEvents();
  }

  function setupEvents() {
    const btn = document.getElementById('filter-btn');
    const dropdown = document.getElementById('dropdown');

    // Direct event handling without cloning
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const dd = dropdown;
      const isVisible = dd.style.display === 'block';
      dd.style.display = isVisible ? 'none' : 'block';
      if (!isVisible) {
        setTimeout(() => dd.classList.add('show'), 10);
      } else {
        dd.classList.remove('show');
      }
    });

    document.addEventListener('click', (e) => {
      if (dropdown && !btn.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove('show');
        setTimeout(() => dropdown.style.display = 'none', 200);
      }
    });

    // Setup dropdown events with event delegation

    dropdown.addEventListener('click', (e) => {
      const item = e.target.closest('.item');
      if (!item) return;

      const action = item.dataset.action;
      if (action) {
        handleAction(action);
        dropdown.classList.remove('show');
        setTimeout(() => dropdown.style.display = 'none', 200);
      }
    });

    // Panel buttons
    const hideBtn = document.getElementById('hide-btn');
    const cancelBtn = document.getElementById('cancel-btn');

    if (hideBtn) {
      hideBtn.addEventListener('click', hideSelected);
    }

    if (cancelBtn) {
      cancelBtn.addEventListener('click', exitSelection);
    }
  }

  function handleAction(action) {
    switch(action) {
      case 'all':
      case 'user':
      case 'ai':
        state.filterMode = action;
        invalidateCache();
        applyFilter();
        updateDropdown();
        break;
      case 'select':
        enterSelection();
        break;
      case 'restore':
        restoreAll();
        break;
    }
  }

  function enterSelection() {
    state.selectionMode = true;
    state.selectedMessages.clear();
    domCache.get('side-panel').style.display = 'flex';
    domCache.get('filter-btn').style.opacity = '0.4';
    invalidateCache();
    addCheckboxes();
    updateCount();
  }

  function exitSelection() {
    state.selectionMode = false;
    state.selectedMessages.clear();
    domCache.get('side-panel').style.display = 'none';
    domCache.get('filter-btn').style.opacity = '1';
    removeCheckboxes();
  }

  function addCheckboxes() {
    getMessages().forEach(msg => {
      // Don't add checkbox to hidden messages
      if (state.hiddenMessageIds.has(msg.id)) return;
      
      // Don't add checkbox to filtered out messages
      if (msg.el.classList.contains('filter-v5-hidden')) return;
      
      // Check for DIRECT child checkbox only
      const existingCheck = Array.from(msg.el.children).find(
        child => child.classList.contains('msg-check')
      );
      if (existingCheck) return;

      const check = document.createElement('div');
      check.className = 'msg-check';
      check.setAttribute('data-msg-id', msg.id);
      check.innerHTML = `<input type="checkbox" id="c${msg.id}"><label for="c${msg.id}"></label>`;
      
      const input = check.querySelector('input');
      input.addEventListener('change', () => {
        if (input.checked) {
          state.selectedMessages.add(msg.id);
          msg.el.classList.add('selected');
        } else {
          state.selectedMessages.delete(msg.id);
          msg.el.classList.remove('selected');
        }
        updateCount();
      });

      msg.el.style.position = 'relative';
      msg.el.insertBefore(check, msg.el.firstChild);
    });
  }

  function removeCheckboxes() {
    document.querySelectorAll('.msg-check').forEach(c => c.remove());
    document.querySelectorAll('[data-testid^="conversation-turn"]').forEach(el => {
      el.classList.remove('selected');
      if (el.style.position === 'relative') {
        el.style.position = '';
      }
    });
    state.selectedMessages.clear();
  }

  function updateCount() {
    const count = state.selectedMessages.size;
    const countEl = domCache.get('panel-count');
    const hideBtn = domCache.get('hide-btn');
    
    if (countEl) {
      countEl.textContent = count === 0 ? 'בחר הודעות' : `${count} נבחרו`;
    }
    if (hideBtn) {
      hideBtn.disabled = count === 0;
    }
  }

  function hideSelected() {
    if (state.selectedMessages.size === 0) return;
    
    // Get all messages once
    const allMessages = getMessages();
    const messagesToHide = [];
    
    state.selectedMessages.forEach(id => {
      const msg = allMessages.find(m => m.id === id);
      if (msg && msg.el && msg.el.parentNode) {
        messagesToHide.push(msg);
        state.hiddenMessageIds.add(id);
      }
    });
    
    // Try to save first
    const saved = saveHidden();
    
    if (saved) {
      // Success: update UI
      messagesToHide.forEach(msg => {
        msg.el.classList.add('filter-v5-hidden', 'hidden-msg');
      });
      
      exitSelection();
      updateBadge();
      invalidateCache();
      applyFilter();
    } else {
      // Rollback
      messagesToHide.forEach(msg => {
        state.hiddenMessageIds.delete(msg.id);
      });
      alert('לא ניתן לשמור את ההסתרות. נסה שוב.');
    }
  }

  function restoreAll() {
    if (state.hiddenMessageIds.size === 0) return;
    
    // Backup current state
    const backup = new Set(state.hiddenMessageIds);
    
    // Clear state
    state.hiddenMessageIds.clear();
    
    // Try to save
    const saved = saveHidden();
    
    if (saved) {
      // Success: update UI
      document.querySelectorAll('.hidden-msg').forEach(el => {
        if (el.parentNode) {
          el.classList.remove('filter-v5-hidden', 'hidden-msg');
        }
      });
      
      updateBadge();
      updateDropdown();
      invalidateCache();
      applyFilter();
    } else {
      // Rollback
      state.hiddenMessageIds = backup;
      alert('לא ניתן לשחזר. נסה שוב.');
    }
  }

  function applyFilter() {
    try {
      const isFiltering = state.filterMode !== 'all';
      const messages = getMessages();

      if (!messages || messages.length === 0) {
        if (DEBUG) console.warn('Filter v5.1: No messages found to filter');
        return;
      }
      
      messages.forEach((msg, index) => {
        try {
          // Enhanced safety checks
          if (!msg || !msg.el || !msg.el.parentNode) {
            if (DEBUG) console.warn(`Filter v5.1: Invalid message at index ${index}`, msg);
            return;
          }

          // Check if element is still in DOM
          if (!document.contains(msg.el)) {
            if (DEBUG) console.warn(`Filter v5.1: Message element not in DOM at index ${index}`);
            return;
          }
          
          const isHidden = state.hiddenMessageIds.has(msg.id);
          let shouldShow = false;

          if (isHidden) {
            shouldShow = false;
          } else {
            switch(state.filterMode) {
              case 'all':
                shouldShow = true;
                break;
              case 'user':
                shouldShow = msg.isUser === true;
                break;
              case 'ai':
                shouldShow = msg.isUser === false;
                break;
              default:
                shouldShow = true;
            }
          }

          // Use class instead of inline style
          msg.el.classList.toggle('filter-v5-hidden', !shouldShow);

          // Add visual separator only when filtering
          if (isFiltering && shouldShow && !state.selectionMode) {
            msg.el.classList.add('filtered');
          } else {
            msg.el.classList.remove('filtered');
          }
        } catch (e) {
          if (DEBUG) console.error(`Filter v5.1: Error processing message at index ${index}:`, e);
        }
      });
    } catch (e) {
      if (DEBUG) console.error('Filter v5.1: Error in applyFilter:', e);
    }
  }

  // Cache invalidation
  function invalidateCache() {
    messagesCache = null;
    cacheTimestamp = 0;
  }

  // Get messages with caching
  function getMessages(forceRefresh = false) {
    const now = Date.now();
    
    // Use cache if valid
    if (!forceRefresh && messagesCache && (now - cacheTimestamp < CACHE_TTL)) {
      return messagesCache;
    }
    
    const turns = getConversationTurns();
    
    messagesCache = Array.from(turns).map((el, index) => {
      let id = el.getAttribute('data-msg-id');
      
      if (!id) {
        // Create stable ID using multiple stable attributes
        id = generateStableId(el, index);
        el.setAttribute('data-msg-id', id);
      }
      
      // Cache the isUser check with multiple detection methods
      if (!el.hasAttribute('data-is-user')) {
        const isUser = detectUserMessage(el);
        el.setAttribute('data-is-user', isUser ? '1' : '0');
      }
      
      const isUser = el.getAttribute('data-is-user') === '1';
      
      return { el, id, isUser };
    });
    
    cacheTimestamp = now;
    return messagesCache;
  }

  // Generate stable ID that doesn't depend on content or position
  function generateStableId(el, index) {
    // Use stable attributes for ID generation
    const stableParts = [];

    // 1. Index in conversation (most stable)
    stableParts.push(`idx_${index}`);

    // 2. Element's class structure (without dynamic classes)
    const classes = Array.from(el.classList).filter(cls =>
      !cls.includes('animate') &&
      !cls.includes('transition') &&
      !cls.includes('hover') &&
      !cls.includes('active')
    ).sort();
    if (classes.length > 0) {
      stableParts.push(`cls_${hashCode(classes.join('_'))}`);
    }

    // 3. Parent structure
    const parent = el.parentElement;
    if (parent) {
      const parentClasses = Array.from(parent.classList).filter(cls =>
        !cls.includes('animate') &&
        !cls.includes('transition')
      ).sort();
      if (parentClasses.length > 0) {
        stableParts.push(`parent_${hashCode(parentClasses.join('_'))}`);
      }
    }

    // 4. Message type (user/ai)
    const isUser = detectUserMessage(el);
    stableParts.push(`type_${isUser ? 'user' : 'ai'}`);

    // 5. First few words (limited to avoid content changes)
    const firstWords = el.textContent.trim().split(/\s+/).slice(0, 3).join('_');
    if (firstWords) {
      stableParts.push(`words_${hashCode(firstWords)}`);
    }

    return stableParts.join('_');
  }

  // Detect if message is from user with multiple methods
  function detectUserMessage(el) {
    // Method 1: data-testid attribute
    const testId = el.getAttribute('data-testid');
    if (testId && testId.includes('user')) {
      return true;
    }
    
    // Method 2: data-message-author-role attribute
    if (el.querySelector('[data-message-author-role="user"]')) {
      return true;
    }
    
    // Method 3: Check for user-specific classes
    const classList = el.className || '';
    if (classList.includes('user') || classList.includes('human')) {
      return true;
    }
    
    // Method 4: Check for assistant-specific classes (inverse logic)
    if (classList.includes('assistant') || classList.includes('ai') || classList.includes('bot')) {
      return false;
    }
    
    // Method 5: Check for common AI indicators in content
    const text = el.textContent.toLowerCase();
    const aiIndicators = ['i\'m an ai', 'i am an ai', 'as an ai', 'i\'m here to help', 'i can help you'];
    if (aiIndicators.some(indicator => text.includes(indicator))) {
      return false;
    }
    
    // Method 6: Check position - user messages often come first in conversation turns
    const parent = el.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const index = siblings.indexOf(el);
      // If it's the first message in a turn, likely user
      if (index === 0) {
        return true;
      }
    }
    
    // Default to false (assume AI if uncertain)
    return false;
  }

  // Simple hash function
  function hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  function updateBadge() {
    const btn = domCache.get('filter-btn');
    if (!btn) return;
    
    const badge = btn.querySelector('.badge');
    if (badge) badge.remove();
    
    if (state.hiddenMessageIds.size > 0) {
      const newBadge = document.createElement('span');
      newBadge.className = 'badge';
      newBadge.textContent = state.hiddenMessageIds.size;
      btn.appendChild(newBadge);
    }
    
    updateDropdown();
  }

  function updateDropdown() {
    const dropdown = domCache.get('dropdown');
    if (!dropdown) return;
    
    // Update filter mode items
    dropdown.querySelectorAll('.item[data-action]').forEach(item => {
      const action = item.dataset.action;
      
      if (action === 'all' || action === 'user' || action === 'ai') {
        const isActive = state.filterMode === action;
        item.classList.toggle('active', isActive);
        
        // Update checkmark
        let text = item.textContent.replace(' ✓', '').trim();
        item.textContent = text + (isActive ? ' ✓' : '');
      }
    });
    
    // Handle restore button
    const existingRestore = dropdown.querySelector('[data-action="restore"]');

    if (state.hiddenMessageIds.size > 0) {
      if (!existingRestore) {
        const restore = document.createElement('div');
        restore.className = 'item restore';
        restore.setAttribute('data-action', 'restore');
        restore.textContent = 'שחזר הכל';
        dropdown.appendChild(restore);
      }
    } else {
      if (existingRestore) {
        existingRestore.remove();
      }
    }
  }

  function saveHidden() {
    try {
      const data = JSON.stringify([...state.hiddenMessageIds]);

      // Check size limit (5MB for localStorage)
      if (data.length > 5000000) {
        if (DEBUG) console.error('Filter v5.1: Too much data to save');
        return false;
      }
      
      // Create backup before saving
      const oldData = localStorage.getItem('filter-v5-hidden');
      if (oldData) {
        localStorage.setItem('filter-v5-hidden-backup', oldData);
      }
      
      localStorage.setItem('filter-v5-hidden', data);
      if (DEBUG) console.log(`Filter v5.1: Saved ${state.hiddenMessageIds.size} hidden messages`);
      return true;
      
    } catch(e) {
      if (DEBUG) console.error('Filter v5.1: Cannot save', e);
      
      // Try to clear backup and retry
      try {
        localStorage.removeItem('filter-v5-hidden-backup');
        const data = JSON.stringify([...state.hiddenMessageIds]);
        localStorage.setItem('filter-v5-hidden', data);
        return true;
      } catch(e2) {
        if (DEBUG) console.error('Filter v5.1: Retry failed', e2);
        return false;
      }
    }
  }

  function loadHidden() {
    try {
      const saved = localStorage.getItem('filter-v5-hidden');
      if (!saved) return;
      
      const parsed = JSON.parse(saved);
      
      // Validate data structure
      if (!Array.isArray(parsed)) {
        if (DEBUG) console.warn('Filter v5.1: Invalid data format, clearing');
        localStorage.removeItem('filter-v5-hidden');
        return;
      }
      
      // Validate each ID
      const validIds = parsed.filter(id => 
        typeof id === 'string' && id.length > 0 && id.length < 200
      );
      
      state.hiddenMessageIds = new Set(validIds);
      if (DEBUG) console.log(`Filter v5.1: Loaded ${validIds.length} hidden messages`);
      
    } catch(e) {
      if (DEBUG) console.error('Filter v5.1: Cannot load hidden messages', e);
      
      // Try backup
      try {
        const backup = localStorage.getItem('filter-v5-hidden-backup');
        if (backup) {
          const parsed = JSON.parse(backup);
          if (Array.isArray(parsed)) {
            state.hiddenMessageIds = new Set(parsed);
            if (DEBUG) console.log('Filter v5.1: Loaded from backup');
          }
        }
      } catch(e2) {
        if (DEBUG) console.error('Filter v5.1: Backup also failed', e2);
      }
    }
  }

  function observeChanges() {
    let localDebounceTimer = null;

    try {
      const observer = new MutationObserver(() => {
        try {
          // Clear any existing timer for this specific observer
          if (localDebounceTimer) {
            clearTimeout(localDebounceTimer);
          }

          localDebounceTimer = setTimeout(() => {
            try {
              if (!document.getElementById('filter-v5')) {
                injectUI();
                domCache.clear(); // Clear cache after UI injection
              }

              if (state.filterMode !== 'all' || state.hiddenMessageIds.size > 0) {
                invalidateCache();
                applyFilter();
              }

              if (state.selectionMode) {
                addCheckboxes();
              }

              localDebounceTimer = null; // Clear reference after execution
            } catch (e) {
              if (DEBUG) console.error('Filter v5.1: Error in observer callback:', e);
            }
          }, 100);
        } catch (e) {
          if (DEBUG) console.error('Filter v5.1: Error in observer:', e);
        }
      });
      
      observer.observe(document.body, {
        childList: true,
        subtree: true
      });

      if (DEBUG) console.log('Filter v5.1: Observer started');
    } catch (e) {
      if (DEBUG) console.error('Filter v5.1: Failed to start observer:', e);
    }
  }

  // Initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
