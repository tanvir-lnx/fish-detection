import os
import numpy as np
import tensorflow as tf
from flask import Flask, request, jsonify, render_template
from PIL import Image

# ============================================
# PREPROCESSING IMPORTS
# ============================================
from tensorflow.keras.applications.inception_v3 import preprocess_input as inception_preprocess
from tensorflow.keras.applications.efficientnet_v2 import preprocess_input as efficient_preprocess

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# ============================================
# 1. LOAD FISH SPECIES MODEL (InceptionV3)
# ============================================
# Models are expected in the local 'models' folder
SPECIES_MODEL_PATH = os.path.join("models", "inceptionV3(Classification).keras")
MATURITY_MODEL_PATH = os.path.join("models", "Efficient(M).keras")

species_model = None
maturity_model = None

try:
    print("Loading Fish Species Model:", SPECIES_MODEL_PATH)
    species_model = tf.keras.models.load_model(SPECIES_MODEL_PATH)
    print("Species Model Loaded ✔")
except Exception as e:
    print(f"❌ Error loading Species Model: {e}")

species_class_names = [
    "Aier", "Bata", "Bhetki", "Common_carp", "Datina",
    "LadyFish_Kilakkan", "Pangas", "Rui", "Shing", "Tilapia"
]

# ============================================
# 2. LOAD MATURITY MODEL (EfficientNet)
# ============================================
try:
    print("Loading Maturity Detection Model:", MATURITY_MODEL_PATH)
    maturity_model = tf.keras.models.load_model(MATURITY_MODEL_PATH)
    print("Maturity Model Loaded ✔")
except Exception as e:
    print(f"❌ Error loading Maturity Model: {e}")

maturity_class_names = ["Immature", "Mature"]


# ============================================
# 3. PREDICT FISH SPECIES (InceptionV3)
# ============================================
def predict_species(image_path, threshold=0.60):
    if species_model is None:
        raise Exception("Species model not loaded")

    print("\n🔵 Step 1: Detecting Fish Species ...")

    img = Image.open(image_path).convert("RGB")
    img = img.resize((299, 299))

    img_array = tf.keras.preprocessing.image.img_to_array(img)
    img_array = inception_preprocess(img_array)
    img_array = np.expand_dims(img_array, axis=0)

    pred = species_model.predict(img_array)[0]

    species_idx = np.argmax(pred)
    species_name = species_class_names[species_idx]
    confidence = pred[species_idx]

    print("\n=== FISH SPECIES PREDICTION ===")
    print(f"Species: {species_name}")
    print(f"Confidence: {confidence:.4f}")

    return species_name, float(confidence)


# ============================================
# 4. PREDICT MATURITY (EfficientNet) — ONLY IF TILAPIA
# ============================================
def predict_maturity(image_path, threshold=0.60):
    if maturity_model is None:
        return None, None

    print("\n🟢 Step 2: Detecting Maturity (Tilapia Only) ...")

    img = Image.open(image_path).convert("RGB")
    img = img.resize((300, 300))

    img_array = tf.keras.preprocessing.image.img_to_array(img)
    img_array = efficient_preprocess(img_array)
    img_array = np.expand_dims(img_array, axis=0)

    pred = maturity_model.predict(img_array)[0]

    mat_idx = np.argmax(pred)
    mat_class = maturity_class_names[mat_idx]
    confidence = pred[mat_idx]

    print("\n=== MATURITY PREDICTION ===")
    print(f"Maturity: {mat_class}")
    print(f"Confidence: {confidence:.4f}")

    return mat_class, float(confidence)


# ============================================
# WEB ROUTES
# ============================================
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/classify', methods=['POST'])
def classify():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    if file:
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], file.filename)
        file.save(filepath)

        try:
            # ---- Run Species Detection ----
            species, species_conf = predict_species(filepath)
            
            result = {
                'species': species,
                'species_conf': species_conf,
                'maturity': None,
                'maturity_conf': None
            }

            # ---- If Tilapia → Run Maturity ----
            if species == "Tilapia":
                print("\nTilapia detected → Running maturity model...")
                maturity, maturity_conf = predict_maturity(filepath)
                if maturity:
                    result['maturity'] = maturity
                    result['maturity_conf'] = maturity_conf

            print("\n🔥 FINAL OUTPUT:")
            print(f"Fish Species: {species} ({species_conf:.4f})")
            if result['maturity']:
                print(f"Maturity: {result['maturity']} ({result['maturity_conf']:.4f})")
            
            os.remove(filepath)
            return jsonify(result)

        except Exception as e:
            print(f"Error: {e}")
            if os.path.exists(filepath):
                os.remove(filepath)
            # If models are missing, we might want to return a helpful error
            if "model not loaded" in str(e):
                 return jsonify({'error': 'Models not found on server. Please ensure .keras files are in models/ directory.'}), 500
            return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)

