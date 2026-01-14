let markers = [];
let editingIndex = null;
let creatingMarker = null; // Track marker yang sedang dibuat
let isRendering = false; // Prevent multiple renders
let fileInput, mapImage, imageContainer, mainGrid, hint, markerCount, markerList, actionButtons;

// Tunggu sampai DOM selesai dimuat
document.addEventListener('DOMContentLoaded', function() {
  fileInput = document.getElementById('fileInput');
  mapImage = document.getElementById('mapImage');
  imageContainer = document.getElementById('imageContainer');
  mainGrid = document.getElementById('mainGrid');
  hint = document.getElementById('hint');
  markerCount = document.getElementById('markerCount');
  markerList = document.getElementById('markerList');
  actionButtons = document.getElementById('actionButtons');

  // Event listeners
  fileInput.addEventListener('change', handleFileUpload);
  mapImage.addEventListener('click', handleMapClick);
  
  // Gunakan debounce untuk resize di mobile
  let resizeTimer;
  window.addEventListener('resize', function() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function() {
      if (!isRendering && editingIndex === null && creatingMarker === null) {
        renderMarkers();
      }
    }, 250);
  });
});

function handleFileUpload(e) {
  const file = e.target.files[0];
  
  if (file) {
    const reader = new FileReader();
    reader.onload = function(event) {
      mapImage.src = event.target.result;
      mainGrid.classList.remove('hidden');
      hint.classList.remove('hidden');
      markers = [];
      editingIndex = null;
      creatingMarker = null;
      
      // Tunggu gambar benar-benar load sebelum render
      mapImage.onload = function() {
        renderMarkers();
      };
    };
    reader.readAsDataURL(file);
  }
}

function handleMapClick(e) {
  if (editingIndex !== null || creatingMarker !== null) return;

  const rect = mapImage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  // Simpan sebagai persentase
  const xPercent = (x / rect.width) * 100;
  const yPercent = (y / rect.height) * 100;

  // Buat marker baru dengan status creating
  creatingMarker = {
    nama: '',
    x: xPercent,
    y: yPercent,
    tempIndex: markers.length
  };

  renderMarkers();
}

function renderMarkers() {
  if (!imageContainer || !mapImage) return;
  if (!mapImage.complete || mapImage.naturalWidth === 0) return; // Pastikan gambar sudah loaded
  if (isRendering) return; // Prevent multiple simultaneous renders
  
  isRendering = true;
  
  // Clear existing markers
  const existingMarkers = imageContainer.querySelectorAll('.marker');
  existingMarkers.forEach(m => m.remove());

  const rect = mapImage.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    isRendering = false;
    return; // Skip jika dimensi 0
  }

  // Render creating marker first if exists
  if (creatingMarker) {
    const xPixel = (creatingMarker.x / 100) * rect.width;
    const yPixel = (creatingMarker.y / 100) * rect.height;

    const markerEl = document.createElement('div');
    markerEl.className = 'marker';
    markerEl.style.left = `${xPixel}px`;
    markerEl.style.top = `${yPixel}px`;
    markerEl.style.zIndex = 3000;

    const markerContent = document.createElement('div');
    markerContent.className = 'marker-content';
    markerContent.innerHTML = `
      <div class="edit-form">
        <input type="text" class="edit-input" id="createInput" placeholder="Nama lokasi...">
        <div class="edit-buttons">
          <button class="btn-save" onclick="saveNewMarker()">Simpan</button>
          <button class="btn-cancel" onclick="cancelNewMarker()">Batal</button>
        </div>
      </div>
      <div class="marker-pin">
        <div class="marker-circle active">
          <div class="marker-dot"></div>
        </div>
        <div class="marker-point active"></div>
      </div>
    `;

    markerEl.appendChild(markerContent);
    imageContainer.appendChild(markerEl);

    setTimeout(() => {
      const input = document.getElementById('createInput');
      if (input && !input.dataset.initialized) {
        input.dataset.initialized = 'true';
        input.focus();
        input.removeEventListener('keypress', handleCreateKeypress);
        input.addEventListener('keypress', handleCreateKeypress);
        
        // Prevent re-render saat focus/blur di mobile
        input.addEventListener('focus', function(e) {
          e.stopPropagation();
        });
        input.addEventListener('blur', function(e) {
          e.stopPropagation();
        });
      }
    }, 100); // Tambah delay sedikit
  }

  // Render existing markers
  markers.forEach((marker, index) => {
    const xPixel = (marker.x / 100) * rect.width;
    const yPixel = (marker.y / 100) * rect.height;

    const markerEl = document.createElement('div');
    markerEl.className = 'marker';
    markerEl.style.left = `${xPixel}px`;
    markerEl.style.top = `${yPixel}px`;
    markerEl.style.zIndex = editingIndex === index ? 2000 : 1000;

    const isEditing = editingIndex === index;
    const markerContent = document.createElement('div');
    markerContent.className = 'marker-content';

    if (isEditing) {
      markerContent.innerHTML = `
        <div class="edit-form">
          <input type="text" class="edit-input" id="editInput${index}" value="${marker.nama}">
          <div class="edit-buttons">
            <button class="btn-save" onclick="saveEdit(${index})">Save</button>
            <button class="btn-cancel" onclick="cancelEdit()">Batal</button>
          </div>
        </div>
        <div class="marker-pin">
          <div class="marker-circle active">
            <div class="marker-dot"></div>
          </div>
          <div class="marker-point active"></div>
        </div>
      `;
    } else {
      markerContent.innerHTML = `
        <div class="marker-label">
          ${marker.nama}
          <button class="delete-btn" onclick="deleteMarker(${index}, event)">×</button>
        </div>
        <div class="marker-pin">
          <div class="marker-circle inactive">
            <div class="marker-dot"></div>
          </div>
          <div class="marker-point inactive"></div>
        </div>
      `;
      markerContent.onclick = function(e) {
        e.stopPropagation();
        if (editingIndex === null && creatingMarker === null) {
          startEdit(index);
        }
      };
      
      // Tambahkan pointer-events none ke label supaya area di sekitarnya bisa diklik
      const labelDiv = markerContent.querySelector('.marker-label');
      if (labelDiv) {
        labelDiv.style.pointerEvents = 'auto';
      }
    }

    markerEl.appendChild(markerContent);
    imageContainer.appendChild(markerEl);

    if (isEditing) {
      setTimeout(() => {
        const input = document.getElementById(`editInput${index}`);
        if (input && !input.dataset.initialized) {
          input.dataset.initialized = 'true';
          input.focus();
          input.select();
          input.removeEventListener('keypress', handleEditKeypress);
          input.addEventListener('keypress', handleEditKeypress);
          
          // Prevent re-render saat focus/blur di mobile
          input.addEventListener('focus', function(e) {
            e.stopPropagation();
          });
          input.addEventListener('blur', function(e) {
            e.stopPropagation();
          });
        }
      }, 100); // Tambah delay sedikit
    }
  });

  updateSidebar();
  isRendering = false; // Release lock
}

// Helper functions untuk keypress
function handleCreateKeypress(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    saveNewMarker();
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelNewMarker();
  }
}

function handleEditKeypress(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    const index = parseInt(e.target.id.replace('editInput', ''));
    saveEdit(index);
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelEdit();
  }
}

function updateSidebar() {
  markerCount.textContent = markers.length;
  
  markerList.innerHTML = markers.map((marker, index) => `
    <div class="marker-item ${editingIndex === index ? 'active' : ''}" onclick="startEdit(${index})">
      <div class="marker-name">${marker.nama}</div>
      <div class="marker-coords">x: ${marker.x.toFixed(2)}%, y: ${marker.y.toFixed(2)}%</div>
    </div>
  `).join('');

  if (markers.length > 0) {
    actionButtons.classList.remove('hidden');
  } else {
    actionButtons.classList.add('hidden');
  }
}

function startEdit(index) {
  if (editingIndex !== null || creatingMarker !== null) return;
  editingIndex = index;
  renderMarkers();
}

function saveNewMarker() {
  const input = document.getElementById('createInput');
  if (input) {
    const nama = input.value.trim() || `Lokasi ${markers.length + 1}`;
    markers.push({
      nama: nama,
      x: creatingMarker.x,
      y: creatingMarker.y
    });
    creatingMarker = null;
    renderMarkers();
  }
}

function cancelNewMarker() {
  creatingMarker = null;
  renderMarkers();
}

function saveEdit(index) {
  const input = document.getElementById(`editInput${index}`);
  if (input && input.value.trim()) {
    markers[index].nama = input.value.trim();
  }
  editingIndex = null;
  renderMarkers();
}

function cancelEdit() {
  editingIndex = null;
  renderMarkers();
}

function deleteMarker(index, event) {
  if (event) event.stopPropagation();
  markers = markers.filter((_, i) => i !== index);
  if (editingIndex === index) editingIndex = null;
  renderMarkers();
}

function exportData() {
  const dataStr = JSON.stringify(markers, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'koordinat-peta.json';
  link.click();
  URL.revokeObjectURL(url);
}

function copyToClipboard() {
  const dataStr = JSON.stringify(markers, null, 2);
  navigator.clipboard.writeText(dataStr).then(() => {
    alert('Data koordinat berhasil dicopy ke clipboard!');
  });
}

function resetAll() {
  if (confirm('Yakin ingin menghapus semua marker?')) {
    markers = [];
    editingIndex = null;
    renderMarkers();
  }
}
