(function() {
    // ==================== DEVICE INFO FUNCTIONS ====================
    
    // Update Jam Digital
    function updateClock() {
      const now = new Date();
      const hours = String(now.getHours()).padStart(2, '0');
      const minutes = String(now.getMinutes()).padStart(2, '0');
      const seconds = String(now.getSeconds()).padStart(2, '0');
      const timeString = `${hours}:${minutes}:${seconds}`;
      const timeText = document.getElementById('timeText');
      if (timeText) timeText.textContent = timeString;
    }
    
    // Update Kalender
    function updateCalendar() {
      const now = new Date();
      const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const dayName = days[now.getDay()];
      const date = String(now.getDate()).padStart(2, '0');
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const year = now.getFullYear();
      const dateString = `${dayName}, ${date}/${month}/${year}`;
      const dateText = document.getElementById('dateText');
      if (dateText) dateText.textContent = dateString;
    }
    
    // Update Battery (jika didukung browser)
    function updateBattery() {
      const batteryText = document.getElementById('batteryText');
      const batteryIcon = document.querySelector('#batteryDisplay i');
      
      if ('getBattery' in navigator) {
        navigator.getBattery().then(function(battery) {
          function updateBatteryInfo() {
            const level = Math.floor(battery.level * 100);
            batteryText.textContent = `${level}%`;
            
            // Update icon berdasarkan level battery
            if (batteryIcon) {
              if (level >= 75) {
                batteryIcon.className = 'fas fa-battery-full';
              } else if (level >= 50) {
                batteryIcon.className = 'fas fa-battery-three-quarters';
              } else if (level >= 25) {
                batteryIcon.className = 'fas fa-battery-half';
              } else if (level >= 10) {
                batteryIcon.className = 'fas fa-battery-quarter';
              } else {
                batteryIcon.className = 'fas fa-battery-empty';
              }
              
              if (!battery.charging) {
                batteryIcon.style.color = '#ffaa00';
              } else {
                batteryIcon.style.color = '#4ade80';
                batteryText.textContent += ' ⚡';
              }
            }
          }
          
          updateBatteryInfo();
          battery.addEventListener('levelchange', updateBatteryInfo);
          battery.addEventListener('chargingchange', updateBatteryInfo);
        }).catch(function() {
          batteryText.textContent = 'Tidak tersedia';
        });
      } else {
        batteryText.textContent = 'Tidak didukung';
      }
    }
    
    // Initialize all device info
    updateClock();
    updateCalendar();
    updateBattery();
    
    // Update clock every second
    setInterval(updateClock, 1000);
    // Update calendar every minute
    setInterval(updateCalendar, 60000);
    
    // ==================== TIKTOK DOWNLOADER FUNCTIONS ====================
    
    // DOM elements
    const fetchBtn = document.getElementById('fetchBtn');
    const urlInput = document.getElementById('tiktokUrl');
    const loadingDiv = document.getElementById('loadingArea');
    const resultDiv = document.getElementById('resultArea');
    const errorDiv = document.getElementById('errorArea');

    function clearResults() {
      resultDiv.innerHTML = '';
      errorDiv.innerHTML = '';
    }

    function showError(msg) {
      errorDiv.innerHTML = `
        <div class="error-message">
          <i class="fas fa-exclamation-triangle" style="font-size: 1.2rem;"></i>
          <span>${msg}</span>
        </div>
      `;
    }

    // Validasi URL TikTok: support semua format shortlink vt.tiktok.com/xxxx
    function isValidTikTokUrl(url) {
      const patterns = [
        /^(https?:\/\/)?(vt|vm)\.tiktok\.com\/[A-Za-z0-9_-]+\/?$/i,
        /^(https?:\/\/)?(www\.)?tiktok\.com\/@[\w.]+\/video\/\d+/i,
        /^(https?:\/\/)?(www\.)?tiktok\.com\/t\/[\w]+\/?/i,
        /^(https?:\/\/)?(www\.)?tiktok\.com\/embed\/\d+/i,
        /^(https?:\/\/)?(www\.|vt\.|vm\.)?tiktok\.com\/.+/i
      ];
      return patterns.some(pattern => pattern.test(url));
    }

    function escapeHtml(str) {
      if (!str) return '';
      return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
      });
    }

    async function fetchTikTokVideo(tiktokUrl) {
      let cleanUrl = tiktokUrl.trim();
      if (!cleanUrl.startsWith('http')) cleanUrl = 'https://' + cleanUrl;
      
      const apiEndpoint = 'https://tikwm.com/api/';
      const params = new URLSearchParams();
      params.append('url', cleanUrl);
      params.append('hd', '1');

      const requestUrl = `${apiEndpoint}?${params.toString()}`;
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      try {
        const response = await fetch(requestUrl, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        
        const jsonData = await response.json();
        
        if (jsonData.code !== 0 || !jsonData.data) {
          let errorMsg = jsonData.msg || 'Video/Image tidak dapat diproses. Pastikan link publik dan konten masih tersedia.';
          throw new Error(errorMsg);
        }
        
        // Cek apakah ini konten gambar (photo/slideshow)
        const isPhoto = jsonData.data.images && jsonData.data.images.length > 0;
        const isVideo = jsonData.data.play || jsonData.data.wmplay || jsonData.data.hdplay;
        
        if (!isPhoto && !isVideo) {
          throw new Error('Tidak menemukan konten (video atau gambar) untuk diunduh.');
        }
        
        return jsonData;
      } catch (err) {
        clearTimeout(timeoutId);
        if (err.name === 'AbortError') {
          throw new Error('Waktu habis. Coba lagi dengan koneksi stabil.');
        }
        throw err;
      }
    }

    // Fungsi untuk render hasil gambar (photo/slideshow)
    function renderPhotoResult(data) {
      const images = data.data.images || [];
      const coverImg = data.data.cover || data.data.origin_cover || '';
      const title = data.data.title || 'Foto TikTok';
      const author = data.data.author?.unique_id || data.data.author?.nickname || 'Pengguna TikTok';
      let duration = data.data.duration ? `${Math.floor(data.data.duration)} detik` : '';
      const likeCount = data.data.digg_count ? `${Number(data.data.digg_count).toLocaleString()} likes` : '';
      const commentCount = data.data.comment_count ? `${Number(data.data.comment_count).toLocaleString()} komentar` : '';
      const shareCount = data.data.share_count ? `${Number(data.data.share_count).toLocaleString()} bagikan` : '';
      
      let metaStats = '';
      if (likeCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-heart" style="color:#FE2C55;"></i> ${likeCount}`;
      if (commentCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-comment"></i> ${commentCount}`;
      if (shareCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-share"></i> ${shareCount}`;
      
      // Generate preview untuk gambar
      let imagesHtml = '';
      if (images.length > 0) {
        imagesHtml = `
          <div class="photo-gallery">
            <div class="gallery-header">
              <i class="fas fa-images"></i> ${images.length} Foto
            </div>
            <div class="gallery-grid" id="galleryGrid">
        `;
        
        images.forEach((imgUrl, index) => {
          imagesHtml += `
            <div class="gallery-item" data-index="${index}" data-url="${imgUrl}">
              <img src="${imgUrl}" alt="Foto ${index + 1}" loading="lazy">
              <div class="gallery-overlay">
                <i class="fas fa-download"></i>
              </div>
            </div>
          `;
        });
        
        imagesHtml += `
            </div>
          </div>
        `;
      }
      
      const photoHtml = `
        <div class="result-card">
          <div class="photo-preview">
            ${imagesHtml || `<img src="${coverImg}" alt="Preview" style="max-width:100%; border-radius:12px;">`}
          </div>
          <div class="info-video">
            <h3><i class="fas fa-image"></i> ${escapeHtml(title.substring(0, 75))}</h3>
            <div class="meta">
              <i class="fas fa-user"></i> @${escapeHtml(author)} 
              ${duration ? `&nbsp;|&nbsp; <i class="fas fa-clock"></i> ${duration}` : ''}
              ${metaStats}
            </div>
            <div class="btn-group">
              <button id="downloadAllBtn" class="btn-solid">
                <i class="fas fa-cloud-download-alt"></i> Download Semua Foto (ZIP)
              </button>
              <button id="copyAllLinksBtn" class="btn-outline">
                <i class="fas fa-link"></i> Salin Semua Tautan
              </button>
            </div>
            <p style="font-size:12px; margin-top:12px; color:#4b5563;">
              <i class="fas fa-check-circle" style="color:#10b981;"></i> Klik gambar untuk download per foto.
              <br><small><i class="fas fa-info-circle"></i> Untuk download semua foto, klik tombol "Download Semua Foto".</small>
            </p>
          </div>
        </div>
      `;
      
      resultDiv.innerHTML = photoHtml;
      
      // Event listener untuk setiap gambar (download per foto)
      const galleryItems = document.querySelectorAll('.gallery-item');
      galleryItems.forEach(item => {
        item.addEventListener('click', async (e) => {
          e.stopPropagation();
          const imgUrl = item.getAttribute('data-url');
          if (imgUrl) {
            await downloadImage(imgUrl, `tiktok_photo_${Date.now()}.jpg`);
          }
        });
      });
      
      // Download semua gambar (ZIP)
      const downloadAllBtn = document.getElementById('downloadAllBtn');
      if (downloadAllBtn && images.length > 0) {
        downloadAllBtn.addEventListener('click', async () => {
          await downloadAllImagesAsZip(images, author, title);
        });
      }
      
      // Copy semua link
      const copyAllLinksBtn = document.getElementById('copyAllLinksBtn');
      if (copyAllLinksBtn) {
        copyAllLinksBtn.addEventListener('click', () => {
          const links = images.join('\n');
          navigator.clipboard.writeText(links).then(() => {
            const originalText = copyAllLinksBtn.innerHTML;
            copyAllLinksBtn.innerHTML = '<i class="fas fa-check"></i> Tersalin!';
            setTimeout(() => {
              copyAllLinksBtn.innerHTML = originalText;
            }, 2000);
          }).catch(() => {
            alert('Gagal menyalin, silakan copy manual.');
          });
        });
      }
    }
    
    // Fungsi download gambar tunggal
    async function downloadImage(imgUrl, filename) {
      try {
        const response = await fetch(imgUrl, {
          mode: 'cors',
          headers: {
            'Referer': 'https://www.tiktok.com/',
            'Origin': 'https://www.tiktok.com'
          }
        });
        if (!response.ok) throw new Error('Gagal mengambil gambar');
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
      } catch (err) {
        console.warn('Download gambar gagal, membuka tab baru', err);
        window.open(imgUrl, '_blank');
      }
    }
    
    // Fungsi download semua gambar sebagai ZIP (menggunakan JSZip)
    async function downloadAllImagesAsZip(images, author, title) {
      // Cek apakah JSZip tersedia
      if (typeof JSZip === 'undefined') {
        // Load JSZip dynamically jika belum ada
        await loadJSZip();
      }
      
      const zip = new JSZip();
      const folder = zip.folder(`tiktok_${author}_${title.substring(0, 30)}`);
      
      const downloadBtn = document.getElementById('downloadAllBtn');
      const originalText = downloadBtn.innerHTML;
      downloadBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Mengompres gambar...';
      downloadBtn.disabled = true;
      
      try {
        const promises = images.map(async (imgUrl, index) => {
          const response = await fetch(imgUrl);
          const blob = await response.blob();
          const extension = blob.type.split('/')[1] || 'jpg';
          folder.file(`foto_${index + 1}.${extension}`, blob);
        });
        
        await Promise.all(promises);
        
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const zipUrl = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = zipUrl;
        a.download = `tiktok_${author}_photos.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(zipUrl);
        
        downloadBtn.innerHTML = '<i class="fas fa-check"></i> Berhasil!';
        setTimeout(() => {
          downloadBtn.innerHTML = originalText;
          downloadBtn.disabled = false;
        }, 2000);
      } catch (err) {
        console.error('Gagal membuat ZIP:', err);
        downloadBtn.innerHTML = originalText;
        downloadBtn.disabled = false;
        alert('Gagal mengompres gambar. Coba download satu per satu.');
      }
    }
    
    // Load JSZip library
    function loadJSZip() {
      return new Promise((resolve, reject) => {
        if (typeof JSZip !== 'undefined') {
          resolve();
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Gagal memuat library JSZip'));
        document.head.appendChild(script);
      });
    }

    function renderVideoResult(data) {
      const videoUrl = data.data.play || data.data.wmplay || data.data.hdplay;
      const coverImg = data.data.cover || data.data.origin_cover || '';
      const title = data.data.title || 'Video TikTok';
      const author = data.data.author?.unique_id || data.data.author?.nickname || 'Pengguna TikTok';
      let duration = data.data.duration ? `${Math.floor(data.data.duration)} detik` : '';
      const likeCount = data.data.digg_count ? `${Number(data.data.digg_count).toLocaleString()} likes` : '';
      const commentCount = data.data.comment_count ? `${Number(data.data.comment_count).toLocaleString()} komentar` : '';
      const shareCount = data.data.share_count ? `${Number(data.data.share_count).toLocaleString()} bagikan` : '';
      
      let metaStats = '';
      if (likeCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-heart" style="color:#FE2C55;"></i> ${likeCount}`;
      if (commentCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-comment"></i> ${commentCount}`;
      if (shareCount) metaStats += ` &nbsp;|&nbsp; <i class="fas fa-share"></i> ${shareCount}`;
      
      const videoHtml = `
        <div class="result-card">
          <div class="video-preview">
            <video controls preload="metadata" poster="${coverImg}" src="${videoUrl}">
              Browser Anda tidak mendukung video HTML5.
            </video>
          </div>
          <div class="info-video">
            <h3><i class="fab fa-tiktok"></i> ${escapeHtml(title.substring(0, 75))}</h3>
            <div class="meta">
              <i class="fas fa-user"></i> @${escapeHtml(author)} 
              ${duration ? `&nbsp;|&nbsp; <i class="fas fa-clock"></i> ${duration}` : ''}
              ${metaStats}
            </div>
            <div class="btn-group">
              <button id="downloadBtnAction" class="btn-solid">
                <i class="fas fa-cloud-download-alt"></i> Download Video (Tanpa Watermark)
              </button>
              <button id="copyLinkBtnAction" class="btn-outline">
                <i class="fas fa-link"></i> Salin Tautan Video
              </button>
            </div>
            <p style="font-size:12px; margin-top:12px; color:#4b5563;">
              <i class="fas fa-check-circle" style="color:#10b981;"></i> Video bebas watermark, kualitas HD tersedia.
              <br><small><i class="fas fa-info-circle"></i> Klik download, video akan otomatis tersimpan ke perangkat Anda.</small>
            </p>
          </div>
        </div>
      `;
      
      resultDiv.innerHTML = videoHtml;
      
      const copyBtn = document.getElementById('copyLinkBtnAction');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText(videoUrl).then(() => {
            const originalText = copyBtn.innerHTML;
            copyBtn.innerHTML = '<i class="fas fa-check"></i> Tersalin!';
            setTimeout(() => {
              copyBtn.innerHTML = originalText;
            }, 2000);
          }).catch(() => {
            alert('Gagal menyalin, silakan copy manual.');
          });
        });
      }
      
      const downloadBtn = document.getElementById('downloadBtnAction');
      if (downloadBtn) {
        downloadBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          const originalContent = downloadBtn.innerHTML;
          downloadBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Menyiapkan...';
          downloadBtn.disabled = true;
          
          try {
            const response = await fetch(videoUrl, {
              mode: 'cors',
              headers: { 
                'Referer': 'https://www.tiktok.com/',
                'Origin': 'https://www.tiktok.com'
              }
            });
            if (!response.ok) throw new Error('Gagal mengambil file');
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            const safeAuthor = author.replace(/[^a-z0-9]/gi, '_').substring(0, 30);
            const safeTitle = title.replace(/[^a-z0-9]/gi, '_').substring(0, 30);
            a.download = `tiktok_${safeAuthor}_${safeTitle || 'video'}.mp4`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(blobUrl);
          } catch (err) {
            console.warn('Blob download gagal, fallback buka tab baru', err);
            window.open(videoUrl, '_blank');
          } finally {
            downloadBtn.innerHTML = originalContent;
            downloadBtn.disabled = false;
          }
        });
      }
    }
    
    async function handleDownload() {
      clearResults();
      let rawUrl = urlInput.value.trim();
      if (!rawUrl) {
        showError('Masukkan link TikTok terlebih dahulu!\nContoh: https://vt.tiktok.com/abcde/');
        return;
      }
      
      if (!rawUrl.startsWith('http')) {
        rawUrl = 'https://' + rawUrl;
      }
      
      if (!isValidTikTokUrl(rawUrl)) {
        showError('URL tidak valid. Pastikan formatnya:\nhttps://vt.tiktok.com/abcde/');
        return;
      }
      
      loadingDiv.style.display = 'flex';
      fetchBtn.disabled = true;
      fetchBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Memproses link...';
      
      try {
        const videoData = await fetchTikTokVideo(rawUrl);
        
        // Cek apakah ini konten gambar (photo/slideshow)
        const isPhoto = videoData.data.images && videoData.data.images.length > 0;
        
        if (isPhoto) {
          renderPhotoResult(videoData);
        } else {
          renderVideoResult(videoData);
        }
        
        resultDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        console.error(err);
        let userMsg = err.message || 'Gagal memproses konten. Coba periksa link atau coba lagi nanti.';
        if (userMsg.includes('private')) userMsg = 'Konten bersifat privat atau tidak dapat diakses.';
        if (userMsg.includes('deleted')) userMsg = 'Konten sudah dihapus atau tidak tersedia.';
        if (userMsg.includes('rate limit')) userMsg = 'Terlalu banyak permintaan, coba beberapa saat lagi.';
        showError(`⚠️ ${userMsg}`);
      } finally {
        loadingDiv.style.display = 'none';
        fetchBtn.disabled = false;
        fetchBtn.innerHTML = '<i class="fas fa-download"></i> Proses & Download';
      }
    }
    
    fetchBtn.addEventListener('click', handleDownload);
    urlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleDownload();
      }
    });
    
    urlInput.placeholder = "Contoh: https://vt.tiktok.com/abcde";
    
    console.log('TikSaver siap digunakan! Support link shortlink vt.tiktok.com/abcde dan download foto!');
  })();