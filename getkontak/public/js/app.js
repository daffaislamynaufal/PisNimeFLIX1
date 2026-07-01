document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const searchForm = document.getElementById('search-form');
  const phoneInput = document.getElementById('phone-input');
  
  const statusContainer = document.getElementById('status-container');
  const statusText = document.getElementById('status-text');
  
  const resultsSection = document.getElementById('results-section');
  const profileName = document.getElementById('profile-name');
  const profileSubtitle = document.getElementById('profile-subtitle');
  const profileNumber = document.getElementById('profile-number');
  const profileCarrier = document.getElementById('profile-carrier');
  const profileCountry = document.getElementById('profile-country');
  const profileSpam = document.getElementById('profile-spam');
  const profileInitials = document.getElementById('profile-initials');
  
  const tagsGrid = document.getElementById('tags-grid');
  const tagsCountBadge = document.getElementById('tags-count-badge');
  const noTagsFallback = document.getElementById('no-tags-fallback');
  
  const historyList = document.getElementById('history-list');
  const noHistoryFallback = document.getElementById('no-history-fallback');

  // Search History State
  let searchHistory = JSON.parse(localStorage.getItem('getcontact_history') || '[]');

  // Load & Render History
  function renderHistory() {
    historyList.replaceChildren();
    if (searchHistory.length === 0) {
      noHistoryFallback.classList.remove('hidden');
      return;
    }
    
    noHistoryFallback.classList.add('hidden');
    
    searchHistory.forEach(item => {
      const li = document.createElement('li');
      li.className = 'history-item';
      
      const phoneSpan = document.createElement('span');
      phoneSpan.className = 'hist-phone';
      phoneSpan.textContent = item.phone;
      
      const metaSpan = document.createElement('span');
      metaSpan.className = 'hist-meta';
      metaSpan.textContent = item.name ? item.name : 'Unknown';
      
      li.appendChild(phoneSpan);
      li.appendChild(metaSpan);
      
      li.addEventListener('click', () => {
        phoneInput.value = item.phone.startsWith('+') ? item.phone.substring(1) : item.phone;
        triggerSearch(item.phone);
      });
      
      historyList.appendChild(li);
    });
  }
  renderHistory();

  // Save item to history
  function saveToHistory(phone, name) {
    searchHistory = searchHistory.filter(item => item.phone !== phone);
    searchHistory.unshift({ phone, name: name || 'Unknown' });
    searchHistory = searchHistory.slice(0, 10);
    
    localStorage.setItem('getcontact_history', JSON.stringify(searchHistory));
    renderHistory();
  }

  // Trigger Phone Search
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawNumber = phoneInput.value.trim();
    if (!rawNumber) return;
    
    triggerSearch(rawNumber);
  });

  async function triggerSearch(phoneNumber) {
    // Reset UI view
    resultsSection.classList.add('hidden');
    statusContainer.classList.remove('hidden');
    statusText.textContent = `Searching Getcontact for ${phoneNumber}...`;
    
    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ phoneNumber })
      });

      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to retrieve details. Check credentials.');
      }
      
      displayResults(data);
    } catch (err) {
      statusContainer.classList.add('hidden');
      displayErrorMessage(err.message);
    }
  }

  function displayErrorMessage(message) {
    resultsSection.classList.remove('hidden');
    
    // Set profile card error state
    profileName.textContent = 'Error';
    profileSubtitle.textContent = 'Query failed';
    profileNumber.textContent = '-';
    profileCarrier.textContent = '-';
    profileCountry.textContent = '-';
    profileSpam.textContent = 'Failed';
    profileSpam.className = 'value badge danger';
    profileInitials.textContent = '!';
    
    // Clear tags
    tagsGrid.replaceChildren();
    tagsCountBadge.textContent = '0';
    
    noTagsFallback.classList.remove('hidden');
    noTagsFallback.replaceChildren();

    const p = document.createElement('p');
    p.style.color = 'var(--danger)';

    // If credentials are not configured, build error message with a link to admin.html securely
    if (message.includes('credentials are not configured')) {
      p.textContent = 'Getcontact credentials are not configured. Please open the ';
      
      const a = document.createElement('a');
      a.href = 'admin.html';
      a.textContent = 'Admin Panel';
      a.style.color = 'var(--primary)';
      a.style.textDecoration = 'underline';
      
      const textNode = document.createTextNode(' to configure them.');
      
      p.appendChild(a);
      p.appendChild(textNode);
    } else {
      p.textContent = message;
    }
    
    noTagsFallback.appendChild(p);
  }

  function displayResults(data) {
    statusContainer.classList.add('hidden');
    resultsSection.classList.remove('hidden');

    const formattedNum = data.phoneNumber || phoneInput.value.trim();
    
    // 1. Populate Profile details
    if (data.profile) {
      const name = `${data.profile.name || ''} ${data.profile.surname || ''}`.trim() || 'No Name Provided';
      profileName.textContent = name;
      profileSubtitle.textContent = 'Verified Getcontact User';
      profileInitials.textContent = name.charAt(0).toUpperCase();
      
      profileNumber.textContent = formattedNum;
      profileCarrier.textContent = data.profile.operator || 'Unknown';
      profileCountry.textContent = data.profile.country || 'Unknown';
      
      const isSpam = data.profile.spamScore && data.profile.spamScore > 50;
      profileSpam.textContent = data.profile.spamScore ? `${data.profile.spamScore}%` : 'Low';
      profileSpam.className = isSpam ? 'value badge danger' : 'value badge success';
      
      saveToHistory(formattedNum, name);
    } else {
      profileName.textContent = 'Tags Only';
      profileSubtitle.textContent = 'No profile information';
      profileInitials.textContent = 'T';
      
      profileNumber.textContent = formattedNum;
      profileCarrier.textContent = data.tagsError ? 'Error retrieving tags' : 'Unknown';
      profileCountry.textContent = 'Unknown';
      profileSpam.textContent = '-';
      profileSpam.className = 'value badge';
      
      saveToHistory(formattedNum, 'Tags Lookup');
    }

    // 2. Populate Tags Grid
    tagsGrid.replaceChildren();
    const tags = data.tags || [];
    tagsCountBadge.textContent = tags.length;

    if (tags.length === 0) {
      noTagsFallback.classList.remove('hidden');
      noTagsFallback.replaceChildren();
      const p = document.createElement('p');
      p.textContent = data.tagsError ? `Error fetching tags: ${data.tagsError}` : 'No community tags found for this number.';
      noTagsFallback.appendChild(p);
    } else {
      noTagsFallback.classList.add('hidden');
      tags.forEach(tag => {
        const tagDiv = document.createElement('div');
        tagDiv.className = 'tag-item';
        tagDiv.textContent = tag;
        tagsGrid.appendChild(tagDiv);
      });
    }
  }
});
