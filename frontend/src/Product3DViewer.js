import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

function addGem(group, position, size, material) {
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(size, 1), material);
  gem.position.set(...position);
  gem.scale.set(1, 1.15, 0.72);
  group.add(gem);

  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(size * 0.88, size * 0.08, 10, 48),
    new THREE.MeshStandardMaterial({ color: 0xb9bdbe, metalness: 0.82, roughness: 0.2 })
  );
  bezel.position.set(position[0], position[1], position[2] - 0.05);
  group.add(bezel);
}

function createCategoryModel(product) {
  const group = new THREE.Group();
  const description = `${product.category_name || ""} ${product.name || ""}`.toLowerCase();
  const silver = new THREE.MeshStandardMaterial({
    color: 0xc5c9ca,
    metalness: 0.86,
    roughness: 0.2,
  });
  const stone = new THREE.MeshPhysicalMaterial({
    color: 0xc49b70,
    metalness: 0.12,
    roughness: 0.13,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });

  const addLoop = (radius, tube, position = [0, 0, 0]) => {
    const loop = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 20, 120),
      silver
    );
    loop.position.set(...position);
    group.add(loop);
    return loop;
  };

  const addChain = () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.95, 1.25, 0),
      new THREE.Vector3(-0.88, 0.35, 0),
      new THREE.Vector3(0, -0.78, 0),
      new THREE.Vector3(0.88, 0.35, 0),
      new THREE.Vector3(0.95, 1.25, 0),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.035, 10, false), silver));
  };

  if (description.includes("earring")) {
    [-0.55, 0.55].forEach((x) => {
      addLoop(0.3, 0.055, [x, 0.35, 0]);
      addGem(group, [x, -0.18, 0.02], 0.17, stone);
    });
  } else if (description.includes("necklace") || description.includes("pendant")) {
    addChain();
    addGem(group, [0, -0.8, 0.04], 0.34, stone);
  } else if (description.includes("bracelet") || description.includes("anklet")) {
    addLoop(1.05, 0.1);
    addGem(group, [0, 1.02, 0.04], 0.2, stone);
  } else {
    addLoop(0.78, 0.13);
    addGem(group, [0, 0.79, 0.03], 0.27, stone);
  }

  return group;
}

function disposeObject(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value?.isTexture) value.dispose();
      });
      material.dispose();
    });
  });
}

export default function Product3DViewer({ product, modelUrl }) {
  const containerRef = useRef(null);
  const [modelError, setModelError] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f2eee8");

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.15, 4.8);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (error) {
      console.error("Could not initialize the product 3D renderer.", error);
      setModelError("3D previews are unavailable in this browser or device.");
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute(
      "aria-label",
      `Interactive 3D preview of ${product.name}`
    );
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8175, 2.1));
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(3, 4, 5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xd8e5ff, 1.6);
    fillLight.position.set(-4, 1, 2);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xffdfb5, 2.2);
    rimLight.position.set(0, 3, -4);
    scene.add(rimLight);

    const fallbackModel = createCategoryModel(product);
    scene.add(fallbackModel);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 8;
    controls.target.set(0, 0, 0);

    let loadedModel = null;
    let disposed = false;
    let frameId;
    setModelError("");

    if (modelUrl) {
      new GLTFLoader().load(
        modelUrl,
        (gltf) => {
          if (disposed) {
            disposeObject(gltf.scene);
            return;
          }
          const bounds = new THREE.Box3().setFromObject(gltf.scene);
          const size = bounds.getSize(new THREE.Vector3());
          const center = bounds.getCenter(new THREE.Vector3());
          const largestDimension = Math.max(size.x, size.y, size.z);
          if (!Number.isFinite(largestDimension) || largestDimension <= 0) {
            setModelError("This GLB has no visible 3D geometry. Showing the category preview instead.");
            disposeObject(gltf.scene);
            return;
          }

          gltf.scene.position.sub(center);
          loadedModel = new THREE.Group();
          loadedModel.add(gltf.scene);
          loadedModel.scale.setScalar(2.2 / largestDimension);
          scene.remove(fallbackModel);
          scene.add(loadedModel);
        },
        undefined,
        () => {
          if (!disposed) {
            setModelError("The uploaded GLB could not be loaded. Showing the category preview instead.");
          }
        }
      );
    }

    const resize = () => {
      const width = Math.max(container.clientWidth, 320);
      const height = Math.max(container.clientHeight, 360);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();

    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(resize);
    resizeObserver?.observe(container);
    if (!resizeObserver) window.addEventListener("resize", resize);

    const renderFrame = () => {
      controls.update();
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(renderFrame);
    };
    renderFrame();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", resize);
      controls.dispose();
      disposeObject(fallbackModel);
      if (loadedModel) disposeObject(loadedModel);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [modelUrl, product]);

  return (
    <div className="product-3d-viewer">
      <div className="product-3d-canvas" ref={containerRef} />
      <p className="product-3d-instructions">
        Drag to rotate · scroll or pinch to zoom
      </p>
      {!modelUrl && (
        <p className="product-3d-disclaimer">
          Illustrative category model. Upload this product’s GLB in admin for an exact 3D preview.
        </p>
      )}
      {modelError && <p className="product-3d-error" role="status">{modelError}</p>}
    </div>
  );
}
