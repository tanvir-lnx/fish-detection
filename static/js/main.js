document.addEventListener('DOMContentLoaded', () => {
    const uploadZone = document.getElementById('upload-zone');
    const fileInput = document.getElementById('file-input');
    const previewContainer = document.getElementById('preview-container');
    const imagePreview = document.getElementById('image-preview');
    const analyzeBtn = document.getElementById('analyze-btn');
    const resultContainer = document.getElementById('result-container');
    const resultContent = document.getElementById('result-content');
    const loader = document.getElementById('loader');

    // Result Elements
    const speciesName = document.getElementById('species-name');
    const speciesConf = document.getElementById('species-conf');
    const speciesBar = document.getElementById('species-conf-bar');

    const maturitySection = document.getElementById('maturity-section');
    const maturityStatus = document.getElementById('maturity-status');
    const maturityConf = document.getElementById('maturity-conf');
    const maturityBar = document.getElementById('maturity-conf-bar');

    // State Variables
    let selectedFile = null;

    // --- UPLOAD HANDLERS ---
    uploadZone.addEventListener('click', () => fileInput.click());

    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.style.borderColor = '#00f2ff';
    });

    uploadZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        uploadZone.style.borderColor = 'rgba(255, 255, 255, 0.2)';
    });

    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.style.borderColor = 'rgba(255, 255, 255, 0.2)';

        if (e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('Please upload an image file.');
            return;
        }

        selectedFile = file;

        // Show Preview
        const reader = new FileReader();
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
            previewContainer.classList.remove('hidden');
            document.querySelector('.upload-content').classList.add('hidden');
        };
        reader.readAsDataURL(file);

        // Enable Button
        analyzeBtn.disabled = false;

        // Hide previous results
        resultContainer.classList.add('hidden');
        resultContent.classList.add('hidden');

        // TRIGGER 3D: Fish look at upload
        if (window.setAquariumState) {
            window.setAquariumState('FOCUSED');
        }
    }

    // --- ANALYZE HANDLER ---
    analyzeBtn.addEventListener('click', async () => {
        if (!selectedFile) return;

        // UI State: Loading
        analyzeBtn.disabled = true;
        resultContainer.classList.remove('hidden');
        loader.classList.remove('hidden');
        resultContent.classList.add('hidden');

        const formData = new FormData();
        formData.append('file', selectedFile);

        try {
            const response = await fetch('/classify', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.error) {
                alert('Error: ' + data.error);
                resetUI();
                return;
            }

            // Display Results
            loader.classList.add('hidden');
            resultContent.classList.remove('hidden');

            // 1. Species
            speciesName.textContent = data.species;
            const sConfPercent = Math.round(data.species_conf * 100);
            speciesConf.textContent = `${sConfPercent}% Match`;
            speciesBar.style.width = `${sConfPercent}%`;

            // 2. Maturity (Conditional)
            if (data.maturity) {
                maturitySection.classList.remove('hidden');
                maturityStatus.textContent = data.maturity;
                const mConfPercent = Math.round(data.maturity_conf * 100);
                maturityConf.textContent = `${mConfPercent}% Match`;
                maturityBar.style.width = `${mConfPercent}%`;
            } else {
                maturitySection.classList.add('hidden');
            }

            // TRIGGER 3D: Fish go back to normal
            if (window.setAquariumState) {
                window.setAquariumState('SWIMMING');
            }

        } catch (err) {
            console.error(err);
            alert('An error occurred during classification.');
            resetUI();
        } finally {
            analyzeBtn.disabled = false;
        }
    });

    function resetUI() {
        loader.classList.add('hidden');
        if (window.setAquariumState) {
            window.setAquariumState('SWIMMING');
        }
    }
});
