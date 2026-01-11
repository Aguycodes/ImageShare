//The URIs of the REST endpoint
IUPS = "https://prod-18.italynorth.logic.azure.com:443/workflows/5cc340978a544df9ba2bda11c3b85aa3/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=gnqyRME2KKSI6Fr3uTxSUFoelr1yU4QehDXsf5Iyv-M";
RAI = "https://prod-05.italynorth.logic.azure.com:443/workflows/1944efd3a054494a984447e46c0b4bc2/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=UhzjS8Xawqjo1ZstbtJo6fmy2SrzpARzSBGltSb1OS4";

BLOB_ACCOUNT = "https://imagestorage25.blob.core.windows.net";

// Azure endpoints for authentication & user data
REGISTER_USER = "YOUR_AZURE_LOGIC_APP_REGISTER_ENDPOINT";
LOGIN_USER = "YOUR_AZURE_LOGIC_APP_LOGIN_ENDPOINT";
SAVE_INTERACTION = "https://prod-26.italynorth.logic.azure.com:443/workflows/e87850a7c5654ec59f7f36a4940db704/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=v6tC4eRgBLfHBBZKQocsnjARBCInaSqCUxlqkMDPl-s";
GET_INTERACTION = "https://prod-27.italynorth.logic.azure.com:443/workflows/1d2ddf885b5f4beba7652701028ae765/triggers/When_an_HTTP_request_is_received/paths/invoke?api-version=2016-10-01&sp=%2Ftriggers%2FWhen_an_HTTP_request_is_received%2Frun&sv=1.0&sig=0HD8Ksjgqip734Gf2KpDlohvS_NelODQzn7zkvr6WrI";

// Local storage keys
const AUTH_KEY = 'imageshare_auth';
const STORAGE_KEY = 'imageshare_data';

// Keep localStorage as fallback for offline capability
const USE_AZURE = true;

// Initialize app
let allImages = [];
let currentMode = 'creator';
let currentUser = null;

function initializeApp() {
  loadAuthState();
  // set up UI and handlers immediately, do NOT force auth on load
  setupEventListeners();
  // default to creator view on app start
  switchMode('creator');
}

function loadAuthState() {
  const authData = localStorage.getItem(AUTH_KEY);
  if (authData) {
    currentUser = JSON.parse(authData);
    console.log("User logged in:", currentUser.username);
  }
}

function saveAuthState(user) {
  currentUser = user;
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  } catch (e) {
    console.error('Failed to save auth state', e);
  }
  // ensure per-user storage exists immediately after login
  initializeStorage();
}

function logoutUser() {
  currentUser = null;
  try {
    localStorage.removeItem(AUTH_KEY);
  } catch (e) {
    console.error('Failed to remove auth state', e);
  }
  // keep per-user interaction data in localStorage (do not remove STORAGE_KEY_* entries)
  $('#authModal').remove();
  $('#userInfo').hide();
  $('#logoutBtn').hide();
  $('#currentUsername').text('');
  // switch to creator mode after logout
  switchMode('creator');
}

function showAuthModal() {
  const modal = `
    <div id="authModal" class="auth-modal-overlay">
      <div class="auth-modal">
        <div class="auth-tabs">
          <button class="auth-tab-btn active" onclick="switchAuthTab('login')">Sign In</button>
          <button class="auth-tab-btn" onclick="switchAuthTab('register')">Sign Up</button>
        </div>

        <!-- Login Tab -->
        <div id="loginTab" class="auth-tab-content active">
          <h2>Welcome Back</h2>
          <form onsubmit="handleLogin(event)">
            <div class="form-group">
              <label>Username</label>
              <input type="text" id="loginUsername" required>
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" id="loginPassword" required>
            </div>
            <button type="submit" class="auth-btn">Sign In</button>
          </form>
          <p id="loginError" class="auth-error"></p>
        </div>

        <!-- Register Tab -->
        <div id="registerTab" class="auth-tab-content">
          <h2>Create Account</h2>
          <form onsubmit="handleRegister(event)">
            <div class="form-group">
              <label>Username</label>
              <input type="text" id="registerUsername" required>
            </div>
            <div class="form-group">
              <label>Email</label>
              <input type="email" id="registerEmail" required>
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" id="registerPassword" required minlength="6">
            </div>
            <div class="form-group">
              <label>Confirm Password</label>
              <input type="password" id="registerConfirm" required minlength="6">
            </div>
            <button type="submit" class="auth-btn">Create Account</button>
          </form>
          <p id="registerError" class="auth-error"></p>
        </div>
      </div>
    </div>
  `;

  $('body').prepend(modal);
}

function switchAuthTab(tab) {
  $('.auth-tab-content').removeClass('active');
  $('.auth-tab-btn').removeClass('active');
  
  if (tab === 'login') {
    $('#loginTab').addClass('active');
    $('.auth-tab-btn:first').addClass('active');
  } else {
    $('#registerTab').addClass('active');
    $('.auth-tab-btn:last').addClass('active');
  }
}

function handleRegister(event) {
  event.preventDefault();
  
  const username = $('#registerUsername').val().trim();
  const email = $('#registerEmail').val().trim();
  const password = $('#registerPassword').val();
  const confirm = $('#registerConfirm').val();

  if (password !== confirm) {
    $('#registerError').text('Passwords do not match');
    return;
  }

  if (username.length < 3) {
    $('#registerError').text('Username must be at least 3 characters');
    return;
  }

  const users = JSON.parse(localStorage.getItem('users') || '{}');
  
  if (users[username]) {
    $('#registerError').text('Username already exists');
    return;
  }

  users[username] = {
    username: username,
    email: email,
    password: password,
    createdAt: new Date().toISOString()
  };

  localStorage.setItem('users', JSON.stringify(users));

  const user = {
    username: username,
    email: email,
    createdAt: new Date().toISOString()
  };

  saveAuthState(user);
  $('#authModal').remove();
  initializeStorage();
  $('#userInfo').show();
  $('#logoutBtn').show();
  $('#currentUsername').text(currentUser.username);
  
  // Force reload images to show THIS user's likes/comments
  allImages = [];
  switchMode('consumer');
}

function handleLogin(event) {
  event.preventDefault();
  
  const username = $('#loginUsername').val().trim();
  const password = $('#loginPassword').val();

  const users = JSON.parse(localStorage.getItem('users') || '{}');
  
  if (!users[username] || users[username].password !== password) {
    $('#loginError').text('Invalid username or password');
    return;
  }

  const user = {
    username: username,
    email: users[username].email,
    createdAt: users[username].createdAt
  };

  saveAuthState(user);
  $('#authModal').remove();
  initializeStorage();
  $('#userInfo').show();
  $('#logoutBtn').show();
  $('#currentUsername').text(currentUser.username);
  
  // Force reload images to show THIS user's likes/comments
  allImages = [];
  switchMode('consumer');
}

function initializeStorage() {
  if (!currentUser) return;
  const key = `${STORAGE_KEY}_${currentUser.username}`;
  const empty = { likes: {}, ratings: {}, comments: {} };

  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(empty));
      // Only load from Azure if local is truly empty
      if (USE_AZURE) {
        loadFromAzure().then(azure => {
          if (!azure || (!azure.likes && !azure.ratings && !azure.comments)) return;
          const local = JSON.parse(localStorage.getItem(key) || JSON.stringify(empty));
          // Merge: Azure fills in gaps, local takes precedence
          local.likes = Object.assign({}, azure.likes || {}, local.likes);
          local.ratings = Object.assign({}, azure.ratings || {}, local.ratings);
          local.comments = Object.assign({}, azure.comments || {}, local.comments);
          localStorage.setItem(key, JSON.stringify(local));
        }).catch(()=>{});
      }
      return;
    }

    const parsed = JSON.parse(raw);
    parsed.likes = parsed.likes || {};
    parsed.ratings = parsed.ratings || {};
    parsed.comments = parsed.comments || {};
    localStorage.setItem(key, JSON.stringify(parsed));

    // Do NOT sync from Azure on every load (local is source-of-truth)
    // Only uncomment if you want periodic syncing:
    /*
    if (USE_AZURE) {
      loadFromAzure().then(azure => {
        if (!azure) return;
        const local = JSON.parse(localStorage.getItem(key) || JSON.stringify(empty));
        // Azure only fills gaps, local takes precedence
        local.likes = Object.assign({}, azure.likes || {}, local.likes);
        local.ratings = Object.assign({}, azure.ratings || {}, local.ratings);
        local.comments = Object.assign({}, azure.comments || {}, local.comments);
        localStorage.setItem(key, JSON.stringify(local));
      }).catch(()=>{});
    }
    */
  } catch (e) {
    console.error('Error initializing storage for user, resetting to empty', e);
    localStorage.setItem(key, JSON.stringify(empty));
  }
}

function getStorageData() {
  const empty = { likes: {}, ratings: {}, comments: {} };
  if (!currentUser) return empty;

  const key = `${STORAGE_KEY}_${currentUser.username}`;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return initializeStorage() || empty;
    }
    const parsed = JSON.parse(raw);
    return {
      likes: parsed.likes || {},
      ratings: parsed.ratings || {},
      comments: parsed.comments || {}
    };
  } catch (e) {
    console.error('Failed to read storage data, initializing fresh', e);
    return initializeStorage() || empty;
  }
}

function saveStorageData(data) {
  if (!currentUser) return;
  const key = `${STORAGE_KEY}_${currentUser.username}`;
  try {
    // normalize payload
    const payload = {
      likes: data.likes || {},
      ratings: data.ratings || {},
      comments: data.comments || {}
    };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (e) {
    console.error('Failed to save storage data', e);
  }

  // async push to Azure if enabled (best-effort; local is source-of-truth)
  if (USE_AZURE) {
    try {
      saveToAzure({
        username: currentUser.username,
        interactions: {
          likes: data.likes || {},
          ratings: data.ratings || {},
          comments: data.comments || {}
        },
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.warn('Azure save failed (ignored)', e);
    }
  }
}

function saveToAzure(data) {
  if (!currentUser) return;

  $.ajax({
    url: SAVE_INTERACTION,
    type: 'POST',
    contentType: 'application/json',
    data: JSON.stringify({
      username: currentUser.username,
      interactions: data,
      timestamp: new Date().toISOString()
    }),
    success: function(response) {
      console.log("Data saved to Azure:", response);
    },
    error: function(xhr, status, error) {
      console.error("Error saving to Azure:", error);
    }
  });
}

function loadFromAzure() {
  return new Promise((resolve, reject) => {
    if (!currentUser) {
      resolve({ comments: {}, ratings: {}, likes: {} });
      return;
    }

    $.ajax({
      url: GET_INTERACTION,
      type: 'GET',
      dataType: 'json',
      data: { username: currentUser.username },
      success: function(data) {
        console.log("Data loaded from Azure:", data);
        
        let interactions = { comments: {}, ratings: {}, likes: {} };
        
        if (data && data.interactions) {
          interactions = data.interactions;
        } else if (data && typeof data === 'object') {
          interactions = data;
        }
        
        const key = `${STORAGE_KEY}_${currentUser.username}`;
        localStorage.setItem(key, JSON.stringify(interactions));
        resolve(interactions);
      },
      error: function(xhr, status, error) {
        console.error("Error loading from Azure:", error);
        const key = `${STORAGE_KEY}_${currentUser.username}`;
        const data = localStorage.getItem(key);
        resolve(data ? JSON.parse(data) : { comments: {}, ratings: {}, likes: {} });
      }
    });
  });
}

function setupEventListeners() {
  // Creator mode - file upload area
  const fileUploadArea = $('#fileUploadArea');
  const fileInput = $('#UpFile');
  const previewImage = $('#preview-image');

  // Drag and drop
  fileUploadArea.on('dragover', function(e) {
    e.preventDefault();
    $(this).addClass('dragover');
  });

  fileUploadArea.on('dragleave', function() {
    $(this).removeClass('dragover');
  });

  fileUploadArea.on('drop', function(e) {
    e.preventDefault();
    $(this).removeClass('dragover');
    const files = e.originalEvent.dataTransfer.files;
    if (files.length > 0) {
      fileInput[0].files = files;
      displayPreview(files[0]);
    }
  });

  // Click to select file
  fileUploadArea.click(function() {
    fileInput.click();
  });

  fileInput.change(function() {
    if (this.files.length > 0) {
      displayPreview(this.files[0]);
    }
  });

  // Submit form
  $('#subNewForm').click(function() {
    submitNewAsset();
  });

  // Consumer mode - search
  $('#searchInput').on('keyup', function() {
    const searchTerm = $(this).val().toLowerCase();
    filterImages(searchTerm);
  });

  // Load images button
  $('#loadImagesBtn').click(function() {
    switchMode('consumer');
    getImages();
  });

  // Logout button
  $('#logoutBtn').click(function() {
    if (confirm('Are you sure you want to log out?')) {
      logoutUser();
    }
  });
}

function displayPreview(file) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const preview = $('#preview-image');
    preview.attr('src', e.target.result).show();
  };
  reader.readAsDataURL(file);
}

function switchMode(mode) {
  // If switching to creator and a consumer is logged in, warn then log out
  if (mode === 'creator' && currentUser) {
    const proceed = confirm('Switching to Creator will log you out of your consumer account. Continue?');
    if (!proceed) return;
    logoutUser();
  }

  // Require authentication only when switching to consumer mode
  if (mode === 'consumer' && !currentUser) {
    // show auth modal and do not switch yet
    showAuthModal();
    return;
  }

  currentMode = mode;
  
  $('.mode-btn').removeClass('active');
  if (mode === 'creator') {
    $('#creatorModeBtn').addClass('active');
    $('.creator-section').addClass('active');
    $('.consumer-section').removeClass('active');
  } else {
    $('#consumerModeBtn').addClass('active');
    $('.creator-section').removeClass('active');
    $('.consumer-section').addClass('active');
    // ensure per-user storage is ready and load images
    initializeStorage();
    if (allImages.length === 0) {
      getImages();
    }
  }

  // update header user info if logged in
  if (currentUser) {
    $('#userInfo').show();
    $('#logoutBtn').show();
    $('#currentUsername').text(currentUser.username);
  } else {
    $('#userInfo').hide();
    $('#logoutBtn').hide();
    $('#currentUsername').text('');
  }
}

function showAlert(message, type = 'success') {
  const alertHtml = `<div class="alert ${type}"><i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i> ${message}</div>`;
  $('#alertContainer').html(alertHtml);
  
  setTimeout(() => {
    $('#alertContainer').html('');
  }, 4000);
}

function submitNewAsset() {
  if (!$('#title').val() || !$('#UpFile')[0].files[0]) {
    showAlert('Please fill in title and select an image', 'error');
    return;
  }

  const btn = $('#subNewForm');
  btn.prop('disabled', true).html('<i class="fas fa-spinner fa-spin"></i> Posting...');

  const submitData = new FormData(); 
 
  submitData.append('Title', $('#title').val()); 
  submitData.append('Caption', $('#caption').val()); 
  submitData.append('Location', $('#location').val()); 
  submitData.append('PeoplePresent', $('#people').val()); 
  submitData.append('File', $("#UpFile")[0].files[0]); 
   
  $.ajax({ 
    url: IUPS, 
    data: submitData, 
    cache: false, 
    enctype: 'multipart/form-data', 
    contentType: false, 
    processData: false, 
    type: 'POST', 
    success: function(data) {
      showAlert('Image posted successfully! 🎉', 'success');
      
      $('#newAssetForm')[0].reset();
      $('#preview-image').hide();
      
      allImages = [];
      
      btn.prop('disabled', false).html('<i class="fas fa-share"></i> Post Image');
    },
    error: function(xhr, status, error) {
      showAlert('Error posting image. Please try again.', 'error');
      btn.prop('disabled', false).html('<i class="fas fa-share"></i> Post Image');
    }
  }); 
}

function getImages() {
  const container = $('#imageListContainer');
  container.html('<div class="loading"><div class="spinner"></div><p>Loading images...</p></div>');
 
  $.ajax({
    url: RAI,
    type: 'GET',
    dataType: 'json',
    success: function(data) {
      console.log("API Response:", data);
      
      allImages = data || [];
      
      if (allImages.length === 0) {
        container.html('<div class="no-content"><i class="fas fa-inbox"></i><p>No images shared yet. Be the first creator!</p></div>');
        return;
      }
      
      renderImageGrid(allImages);
    },
    error: function(xhr, status, error) {
      console.error("API Error:", status, error);
      container.html('<div class="no-content" style="color: red;"><i class="fas fa-exclamation-triangle"></i><p>Error loading images. Please try again later.</p></div>');
    }
  });
}

function renderImageGrid(imagesToRender) {
  const container = $('#imageListContainer');
  container.html('');
  
  if (imagesToRender.length === 0) {
    container.html('<div class="no-content"><i class="fas fa-search"></i><p>No images match your search.</p></div>');
    return;
  }

  let html = '<div class="image-grid">';
  
  imagesToRender.forEach(function(image, index) {
    // use stable image id (do NOT use Date.now())
    const imageId = getImageId(image) + '_' + index; // index suffix avoids collision for same filepath
    const imgSrc = BLOB_ACCOUNT + image.filepath;
    const storage = getStorageData();
    const imageLikes = storage.likes[imageId] ? 1 : 0; // User-specific like
    const imageRating = storage.ratings[imageId] || 0;
    const imageComments = storage.comments[imageId] || [];

    html += `
      <div class="image-card" data-image-id="${imageId}">
        <div class="image-header">${escapeHtml(image.title || 'Untitled')}</div>
        <div class="image-container">
          <img src="${imgSrc}" alt="${escapeHtml(image.title || 'Image')}">
        </div>
        <div class="image-body">
          <div class="image-meta">
            ${image.location ? '<div><i class="fas fa-map-marker-alt"></i> ' + escapeHtml(image.location) + '</div>' : ''}
            ${image.peoplePresent ? '<div><i class="fas fa-users"></i> ' + escapeHtml(image.peoplePresent) + '</div>' : ''}
            ${image.caption ? '<div><i class="fas fa-align-left"></i> ' + escapeHtml(image.caption) + '</div>' : ''}
          </div>
        </div>

        <div class="image-actions">
          <button class="action-btn like-btn ${imageLikes ? 'liked' : ''}" data-image-id="${imageId}">
            <i class="fas fa-heart"></i> <span>${imageLikes ? 'Liked' : 'Like'}</span>
          </button>
          <button class="action-btn" onclick="toggleCommentForm('${imageId}')">
            <i class="fas fa-comment"></i> <span>${imageComments.length}</span>
          </button>
          <button class="action-btn" onclick="scrollToRating('${imageId}')">
            <i class="fas fa-star"></i> <span>${imageRating > 0 ? imageRating.toFixed(1) : 'Rate'}</span>
          </button>
        </div>

        <div class="comments-section">
          ${renderComments(imageComments)}
          <div class="comment-form" style="display: none;" data-comment-form="${imageId}">
            <input type="text" class="comment-input" placeholder="Add a comment..." data-image-id="${imageId}">
            <button type="button" class="comment-btn" onclick="addComment('${imageId}')">Post</button>
          </div>
        </div>

        <div style="padding: 12px 15px; border-top: 1px solid #efefef;">
          <div style="margin-bottom: 10px; font-weight: 600; font-size: 13px;">Rate this image</div>
          <div class="rating-stars" data-image-id="${imageId}">
            ${generateStars(imageId, imageRating)}
          </div>
        </div>
      </div>
    `;
  });

  html += '</div>';
  container.html(html);

  $('.like-btn').click(function() {
    const imageId = $(this).data('image-id');
    toggleLike(imageId, $(this));
  });

  attachStarListeners();
  
  $('.comment-input').keypress(function(e) {
    if (e.which == 13) {
      const imageId = $(this).data('image-id');
      addComment(imageId);
    }
  });
}

function renderComments(comments) {
  if (!comments || comments.length === 0) return '';
  
  let html = '';
  comments.forEach(function(c) {
    // comment may be string (legacy) or object { author, text }
    const author = (typeof c === 'string') ? currentUser?.username || 'User' : (c.author || 'User');
    const text = (typeof c === 'string') ? c : (c.text || '');
    html += `
      <div class="comment">
        <span class="comment-author">${escapeHtml(author)}:</span>
        <span class="comment-text">${escapeHtml(text)}</span>
      </div>
    `;
  });
  return html;
}

function generateStars(imageId, rating) {
  let html = '';
  for (let i = 1; i <= 5; i++) {
    const filled = i <= rating ? 'filled' : '';
    html += `<i class="fas fa-star star ${filled}" data-image-id="${imageId}" data-rating="${i}"></i>`;
  }
  return html;
}

function attachStarListeners() {
  $('.star').hover(
    function() {
      const rating = $(this).data('rating');
      const imageId = $(this).data('image-id');
      const stars = $(`.rating-stars[data-image-id="${imageId}"] .star`);
      stars.each(function(index) {
        if (index < rating) {
          $(this).addClass('hover');
        } else {
          $(this).removeClass('hover');
        }
      });
    },
    function() {
      $(`.rating-stars .star`).removeClass('hover');
    }
  );

  $('.star').click(function() {
    const rating = $(this).data('rating');
    const imageId = $(this).data('image-id');
    saveRating(imageId, rating);
  });
}

function saveRating(imageId, rating) {
  const storage = getStorageData();
  storage.ratings[imageId] = rating;
  saveStorageData(storage);

  const stars = $(`.rating-stars[data-image-id="${imageId}"] .star`);
  stars.each(function(index) {
    if (index < rating) {
      $(this).addClass('filled');
    } else {
      $(this).removeClass('filled');
    }
  });

  showAlert('Thanks for rating! ⭐', 'success');
}

function toggleLike(imageId, button) {
  const storage = getStorageData();

  if (button.hasClass('liked')) {
    delete storage.likes[imageId];
    button.removeClass('liked').find('span').text('Like');
  } else {
    storage.likes[imageId] = true;
    button.addClass('liked').find('span').text('Liked');
  }

  saveStorageData(storage);
}

function toggleCommentForm(imageId) {
  const form = $(`[data-comment-form="${imageId}"]`);
  form.toggle();
  if (form.is(':visible')) {
    form.find('.comment-input').focus();
  }
}

function scrollToRating(imageId) {
  const card = $(`.image-card[data-image-id="${imageId}"]`);
  $('html, body').animate({
    scrollTop: card.find('.rating-stars').offset().top - 100
  }, 300);
}

function addComment(imageId) {
  if (!currentUser) {
    showAlert('Please sign in to comment', 'error');
    showAuthModal();
    return;
  }

  const input = $(`.comment-form[data-comment-form="${imageId}"] .comment-input`);
  const commentText = input.val().trim();

  if (!commentText) {
    showAlert('Comment cannot be empty', 'error');
    return;
  }

  const storage = getStorageData();
  if (!storage.comments[imageId]) {
    storage.comments[imageId] = [];
  }

  // store structured comment so it remains correct across sessions
  storage.comments[imageId].push({
    author: currentUser.username,
    text: commentText,
    timestamp: new Date().toISOString()
  });

  saveStorageData(storage);

  const card = $(`.image-card[data-image-id="${imageId}"]`);
  const commentCountSpan = card.find('.action-btn').eq(1).find('span');
  const newCount = (storage.comments[imageId] || []).length;
  commentCountSpan.text(newCount);

  const commentsSection = card.find('.comments-section');
  let commentsHtml = renderComments(storage.comments[imageId]);
  commentsHtml += `<div class="comment-form" data-comment-form="${imageId}"><input type="text" class="comment-input" placeholder="Add a comment..." data-image-id="${imageId}"><button type="button" class="comment-btn" onclick="addComment('${imageId}')">Post</button></div>`;
  commentsSection.html(commentsHtml);
  commentsSection.find('.comment-form').show();

  input.val('');
  showAlert('Comment added! 💬', 'success');

  $(`.comment-form[data-comment-form="${imageId}"] .comment-input`).keypress(function(e) {
    if (e.which == 13) {
      addComment(imageId);
    }
  });
}

function filterImages(searchTerm) {
  if (!searchTerm) {
    renderImageGrid(allImages);
    return;
  }

  const filtered = allImages.filter(function(image) {
    const title = (image.title || '').toLowerCase();
    const location = (image.location || '').toLowerCase();
    const people = (image.peoplePresent || '').toLowerCase();
    const caption = (image.caption || '').toLowerCase();

    return title.includes(searchTerm) || location.includes(searchTerm) || 
           people.includes(searchTerm) || caption.includes(searchTerm);
  });

  renderImageGrid(filtered);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function getImageId(image) {
  // stable id: prefer backend id, otherwise derive from filepath
  if (image && image.id) return String(image.id);
  const fp = String(image.filepath || image.url || image.filename || '');
  // encode and sanitize to keep it filesystem/URL safe
  return 'img_' + encodeURIComponent(fp).replace(/[^a-zA-Z0-9_-]/g, '_');
}

// Initialize app when document is ready
$(document).ready(function() {
  initializeApp();
});

