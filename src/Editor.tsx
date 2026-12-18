import React, { useCallback, useEffect, useRef, useState } from 'react';
import { v4 as uuidv4 } from "uuid";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Typography, useMediaQuery } from "@mui/material";
import { toast } from "react-toastify";
import ThreeJsField from "./ThreeJsField.tsx";
import Settingsbar, { type SettingsbarHandle } from "./Settingsbar.tsx";
import Shapebar from "./Shapebar.tsx";
import CanvasToolbar from "./editor/CanvasToolbar";
import EditorHeader from "./editor/EditorHeader";
import ShapeContextBar from "./editor/ShapeContextBar";
import { useShapeHistory } from "./useShapeHistory";
import { mirrorShape } from "./geometry/mirrorShape";
import { attachToNearest, NudgeDirection, nudgeShape, snapIfTouching } from "./geometry/attach";
import type { TransformMode } from "./editor/types";
import * as THREE from "three";
import { useEditorState } from "./editor/useEditorState";
import { useT } from "./i18n/LanguageProvider";
import PremiumTryBanner from "./premium/PremiumTryBanner";

// Tot en met deze breedte (telefoons, tablets staand) krijgt de editor de telefoonindeling:
// zelfde grens als de mobiele stijlen in styles.css.
const PHONE_LAYOUT_QUERY = "(max-width: 899px)";

// De editor voor één ontwerp (/:amigurumi_id/editor). Alle state zit in useEditorState;
// welk ontwerp het is komt uit de URL, zodat herladen en een gedeelde link gewoon werken.
const Editor = () => {
    const { amigurumi_id: amigurumiId = '' } = useParams();
    const t = useT();
    const threeJsContainerRef = useRef<HTMLCanvasElement>(null);
    const settingsbarRef = useRef<SettingsbarHandle>(null);
    const isPhone = useMediaQuery(PHONE_LAYOUT_QUERY, { noSsr: true });
    const {
        loading,
        amigurumi,
        droppedShapes,
        setDroppedShapes,
        yarnInfo,
        handleUpdateYarnInfo,
        activeId,
        setActiveId,
        activeShape,
        dragging,
        setDragging,
        camera,
        setCamera,
        shapeColor,
        setShapeColor,
        setView,
        onSetView,
        transformMode,
        setTransformMode,
        showGrid,
        setShowGrid,
        handleUpdateShape,
        handleDeleteShape,
        persistNewShape,
        unsavedPremiumShapes,
    } = useEditorState(amigurumiId);

    // Zet een eerdere toestand terug: in de state, en het verschil met de huidige toestand
    // ook in Firestore — verwijderde vormen weer aanmaken, toegevoegde weer weghalen en
    // gewijzigde via de gewone (debounced) update, zodat die een nog lopende update vervangt.
    const applySnapshot = useCallback((target: Shape[], current: Shape[]) => {
        const targetIds = new Set(target.map((shape) => shape.id));
        const currentById = new Map(current.map((shape) => [shape.id, shape]));

        current.forEach((shape) => {
            if (!targetIds.has(shape.id)) handleDeleteShape(shape.id);
        });
        target.forEach((shape) => {
            const before = currentById.get(shape.id);
            if (!before) {
                persistNewShape({ ...shape, amigurumi_id: amigurumiId }).catch((error) => console.error("Fout bij terugzetten van vorm:", error));
            } else if (before !== shape) {
                handleUpdateShape(shape);
            }
        });
        setDroppedShapes(target);
    }, [handleDeleteShape, handleUpdateShape, setDroppedShapes, amigurumiId, persistNewShape]);

    const history = useShapeHistory(droppedShapes, applySnapshot);
    const { checkpoint, undo, redo, reset: resetHistory } = history;

    // Telefoon: het instellingenpaneel gaat alleen open met ⚙ (in de kopregel of de
    // contextbalk), niet vanzelf bij selecteren; selectie opheffen klapt het weer dicht.
    const [sheetOpen, setSheetOpen] = useState(false);
    useEffect(() => {
        if (activeId === null) setSheetOpen(false);
    }, [activeId]);

    const navigate = useNavigate();
    // Terug naar waar je vandaan kwam; via een gedeelde link of na herladen is er geen
    // vorige pagina in de app, dan naar je eigen patronen.
    const goBack = useCallback(() => {
        if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
        else navigate("/myPatterns");
    }, [navigate]);

    // ⚙ in de kopregel: met een geselecteerde vorm de vorminstellingen, anders het garen.
    const toggleSettings = useCallback(() => {
        if (sheetOpen) {
            setSheetOpen(false);
            return;
        }
        settingsbarRef.current?.showTab(activeId !== null ? "shape" : "yarn");
        setSheetOpen(true);
    }, [sheetOpen, activeId]);

    const openShapeSettings = useCallback(() => {
        settingsbarRef.current?.showTab("shape");
        setSheetOpen(true);
    }, []);

    // Ander ontwerp (of opnieuw geladen): de geschiedenis van het vorige telt niet meer.
    useEffect(() => {
        if (!loading) resetHistory();
    }, [loading, amigurumiId, resetHistory]);

    // Alle wijzigingen door de gebruiker lopen via deze wrappers, zodat er vooraf een
    // undo-stap wordt vastgelegd.
    const updateShape = useCallback((shape: Shape) => {
        checkpoint();
        handleUpdateShape(shape);
    }, [checkpoint, handleUpdateShape]);

    // Wijzigingen uit de vorminstellingen. Een borduursel dat een andere maat of soort krijgt,
    // wordt opnieuw aangesloten: hoe ver de draadjes meebuigen hangt af van hoeveel van het
    // oppervlak ze beslaan (op een kleine snuit veel meer dan op een hoofd). Het borduursel
    // blijft daarbij op z'n plek.
    const updateShapeFromSettings = useCallback((shape: Shape) => {
        const previous = droppedShapes.find((other) => other.id === shape.id);
        const refit = shape.type === "Embroidery" && previous
            && (["width", "length", "zoom", "detail"] as const).some((key) => previous[key] !== shape[key]);
        updateShape(refit ? snapIfTouching(shape, droppedShapes)?.shape ?? shape : shape);
    }, [droppedShapes, updateShape]);

    const deleteShape = useCallback((id: string) => {
        checkpoint();
        handleDeleteShape(id);
    }, [checkpoint, handleDeleteShape]);

    const setShapesFromUser = useCallback((update: React.SetStateAction<Shape[]>) => {
        checkpoint();
        setDroppedShapes(update);
    }, [checkpoint, setDroppedShapes]);

    const handleMirrorShape = useCallback((id: string) => {
        const source = droppedShapes.find((shape) => shape.id === id);
        if (!source) return;
        const mirrored: Shape & { amigurumi_id: string } = {
            ...mirrorShape(source, droppedShapes),
            id: uuidv4(),
            amigurumi_id: amigurumiId,
            name: source.name ? t("editor.mirroredName", { name: source.name }) : null,
        };
        checkpoint();
        setDroppedShapes((prev) => [...prev, mirrored]);
        setActiveId(mirrored.id);
        persistNewShape(mirrored).catch((error) => {
            console.error("Fout bij opslaan van gespiegelde vorm:", error);
            toast.error(t("errors.saveShape", { message: String(error) }));
        });
    }, [droppedShapes, checkpoint, setDroppedShapes, setActiveId, t, amigurumiId, persistNewShape]);

    // Sluit de vorm netjes aan op de dichtstbijzijnde andere vorm (zie geometry/attach.ts).
    // Via updateShape, dus met een undo-stap en gewoon opgeslagen.
    const handleAttachShape = useCallback((id: string) => {
        const source = droppedShapes.find((shape) => shape.id === id);
        if (!source) return;
        const result = attachToNearest(source, droppedShapes);
        if (!result) {
            toast.info(t("editor.attachNoTarget"));
            return;
        }
        updateShape(result.shape);
        const target = droppedShapes.find((shape) => shape.id === result.targetId);
        toast.success(t("editor.attached", { name: target?.name || t(`shapes.${target?.type ?? "Sphere"}`) }));
    }, [droppedShapes, updateShape, t]);

    // Na verplaatsen met de gizmo: raakt de vorm een andere, dan klikt hij er netjes op vast
    // (niet na draaien of schalen: dat zou je eigen draaiing ongedaan maken). Een frame later,
    // zodat de laatste positie van het slepen al in de state staat.
    const shapesRef = useRef(droppedShapes);
    shapesRef.current = droppedShapes;
    const handleTransformEnd = useCallback((id: string, mode: TransformMode) => {
        if (mode !== "translate") return;
        requestAnimationFrame(() => {
            const shape = shapesRef.current.find((s) => s.id === id);
            if (!shape) return;
            const snapped = snapIfTouching(shape, shapesRef.current);
            if (snapped) updateShape(snapped.shape);
        });
    }, [updateShape]);

    // Pijltjes verschuiven de geselecteerde vorm, links/rechts/omhoog/omlaag zoals je het op
    // het scherm ziet (Shift = fijner). Zit hij aan een andere vorm vast, dan schuift hij
    // over dat oppervlak en blijft hij aangesloten; een losse vorm die een andere raakt, sluit
    // er vanzelf op aan (zie nudgeShape). Snel achter elkaar drukken is één undo-stap.
    useEffect(() => {
        const directions: Record<string, NudgeDirection> = {
            ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            const direction = directions[event.key];
            if (!direction || !activeId || event.ctrlKey || event.metaKey || event.altKey) return;
            const activeElement = document.activeElement as HTMLElement | null;
            if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable)) return;
            const shape = droppedShapes.find((s) => s.id === activeId);
            if (!shape) return;
            event.preventDefault();
            const quaternion = camera?.quaternion ?? new THREE.Quaternion();
            const view = {
                right: new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion),
                up: new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion),
            };
            updateShape(nudgeShape(shape, droppedShapes, direction, view, event.shiftKey).shape);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeId, droppedShapes, camera, updateShape]);

    // Ctrl/Cmd+Z = ongedaan maken, Ctrl/Cmd+Shift+Z of Ctrl+Y = opnieuw. Niet in invoervelden,
    // daar hoort Ctrl+Z bij de tekst.
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const activeElement = document.activeElement as HTMLElement | null;
            if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) return;
            if (!(event.ctrlKey || event.metaKey)) return;
            const key = event.key.toLowerCase();
            if (key === 'z' && !event.shiftKey) {
                event.preventDefault();
                undo();
            } else if ((key === 'z' && event.shiftKey) || key === 'y') {
                event.preventDefault();
                redo();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [undo, redo]);

    if (!loading && !amigurumi) {
        return (
            <Box sx={{ p: 5 }}>
                <Typography>{t('editor.notFound')}</Typography>
            </Box>
        );
    }

    const threeJsField = (
        <ThreeJsField
            droppedShapes={droppedShapes}
            threeJsContainerRef={threeJsContainerRef}
            activeId={activeId}
            setActiveId={setActiveId}
            onUpdateShape={updateShape}
            setCamera={setCamera}
            onDeleteShape={deleteShape}
            onSetView={onSetView}
            transformMode={transformMode}
            setTransformMode={setTransformMode}
            setShowGrid={setShowGrid}
            showGrid={showGrid}
            onTransformEnd={handleTransformEnd}
        />
    );

    const settingsbar = (
        <Settingsbar
            amigurumiId={amigurumiId}
            activeShape={activeShape}
            onUpdateShape={updateShapeFromSettings}
            shapeColor={shapeColor}
            setShapeColor={setShapeColor}
            droppedShapes={droppedShapes}
            onUpdateYarnInfo={handleUpdateYarnInfo}
            yarnInfo={yarnInfo}
            compact={isPhone}
            onClose={isPhone ? () => setSheetOpen(false) : undefined}
            actionsRef={settingsbarRef}
        />
    );

    // De werkbalk ligt over het canvas (zie CanvasToolbar voor de twee varianten).
    const canvasArea = (
        <div className="editor-canvas-area">
            {threeJsField}
            <PremiumTryBanner count={unsavedPremiumShapes} />
            <CanvasToolbar
                variant={isPhone ? "phone" : "desktop"}
                setView={setView}
                transformMode={transformMode}
                setTransformMode={setTransformMode}
                selectedId={activeId}
                showGrid={showGrid}
                setShowGrid={setShowGrid}
                onUndo={undo}
                onRedo={redo}
                canUndo={history.canUndo}
                canRedo={history.canRedo}
                onAttachShape={handleAttachShape}
                onMirrorShape={handleMirrorShape}
                onDeleteShape={deleteShape}
            />
        </div>
    );

    const shapebar = (layout: "sidebar" | "strip") => (
        <Shapebar
            amigurumiId={amigurumiId}
            shapes={droppedShapes}
            setActiveId={setActiveId}
            threeJsContainerRef={threeJsContainerRef}
            dragging={dragging}
            setDragging={setDragging}
            camera={camera}
            setDroppedShapes={setShapesFromUser}
            persistNewShape={persistNewShape}
            layout={layout}
        />
    );

    // Telefoon: eigen kopregel (i.p.v. de navigatiebalk van de app), het canvas vult de rest,
    // en onderaan de vormenstrook, of bij een geselecteerde vorm de contextbalk. Het paneel met
    // alle instellingen schuift er pas overheen als je op ⚙ tikt.
    if (isPhone) {
        return (
            <div className="editor editor--phone">
                <EditorHeader
                    name={amigurumi?.name ?? ""}
                    onBack={goBack}
                    onUndo={undo}
                    onRedo={redo}
                    canUndo={history.canUndo}
                    canRedo={history.canRedo}
                    settingsOpen={sheetOpen}
                    onToggleSettings={toggleSettings}
                    onOpenPattern={() => settingsbarRef.current?.openPattern()}
                    canOpenPattern={droppedShapes.length > 0}
                />
                {canvasArea}
                {!sheetOpen && (activeShape ? (
                    <ShapeContextBar
                        shape={activeShape}
                        onAttach={() => handleAttachShape(activeShape.id)}
                        onMirror={() => handleMirrorShape(activeShape.id)}
                        onDelete={() => deleteShape(activeShape.id)}
                        onOpenSettings={openShapeSettings}
                        onDeselect={() => setActiveId(null)}
                    />
                ) : shapebar("strip"))}
                {/* Dicht: helemaal weg, maar wel gemonteerd, zodat bv. niet-opgeslagen garen bewaard blijft. */}
                <div className={`editor-sheet ${sheetOpen ? "editor-sheet--open" : ""}`}>
                    {settingsbar}
                </div>
            </div>
        );
    }

    return (
        <div className="editor">
            <nav className="Navbar">{shapebar("sidebar")}</nav>
            {canvasArea}
            {settingsbar}
        </div>
    );
};

export default Editor;
