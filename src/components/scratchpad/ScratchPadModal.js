// Faz 9 — karalama defteri modalı. Araç çubuğu (kalem/silgi/renk/kalınlık),
// geri/ileri, temizle ve debounce'lu yerel kayıt burada yönetilir.
// Depolama repository üzerinden yapılır; deneme süresi bu modalın dışında akar.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as repo from '../../repository';
import { ScratchPad } from './ScratchPad';
import {
  SCRATCHPAD_VERSION,
  DEFAULT_BUDGET_POINTS,
  normalizeScratchpad,
  beginStroke,
  extendStroke,
  endStroke,
  undoStroke,
  redoStroke,
  clearStrokes,
  trimToBudget,
  createToolState,
  selectTool,
  eraserTool,
  createDebouncedSave,
  TOOL_PEN,
  TOOL_ERASER,
  PEN_COLORS,
  PEN_WIDTHS,
  ERASER_WIDTHS,
} from '../../scratchpad';

const C = {
  bg: '#F7F6F1',
  card: '#FFFFFF',
  ink: '#302A36',
  primary: '#5C4F70',
  primarySoft: '#EEEAF7',
  muted: '#756B80',
  faint: '#938A9E',
  border: '#E8E2EE',
  accent: '#C77B48',
};

export function ScratchPadModal({ visible, questionId, onClose }) {
  const [strokes, setStrokes] = useState([]);
  const [tool, setTool] = useState(() => createToolState());
  const [redoStack, setRedoStack] = useState([]);

  const activeIdRef = useRef(null);
  const toolRef = useRef(tool);
  toolRef.current = tool;
  const questionIdRef = useRef(questionId);
  questionIdRef.current = questionId;

  const saveCb = useCallback(async (value) => {
    const pad = trimToBudget(normalizeScratchpad(value), DEFAULT_BUDGET_POINTS);
    await repo.saveScratchpad(questionIdRef.current, pad);
  }, []);

  const saverRef = useRef(null);
  if (!saverRef.current) saverRef.current = createDebouncedSave(saveCb, 700);

  const skipSaveRef = useRef(false);

  // Açılışta sorunun mevcut karalamasını yükle; önceki bekleyen kaydı tamamla.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    saverRef.current.flush().then(async () => {
      if (cancelled) return;
      const pad = await repo.getScratchpad(questionIdRef.current);
      if (cancelled) return;
      skipSaveRef.current = true;
      setStrokes(normalizeScratchpad(pad).strokes);
      setRedoStack([]);
    });
    return () => { cancelled = true; };
  }, [visible, questionId]);

  // Çizim değiştikçe debounce'lu kayıt.
  useEffect(() => {
    if (!visible) return;
    if (skipSaveRef.current) {
      skipSaveRef.current = false;
      return;
    }
    saverRef.current.schedule({
      version: SCRATCHPAD_VERSION,
      strokes,
      updatedAt: new Date().toISOString(),
    });
  }, [strokes, visible]);

  const handleStart = useCallback((point) => {
    setRedoStack([]);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    activeIdRef.current = id;
    setStrokes((prev) => beginStroke(prev, {
      id,
      tool: toolRef.current.tool,
      color: toolRef.current.color,
      width: toolRef.current.width,
      point,
    }));
  }, []);

  const handleMove = useCallback((point) => {
    const id = activeIdRef.current;
    if (!id) return;
    setStrokes((prev) => extendStroke(prev, id, point));
  }, []);

  const handleEnd = useCallback(() => {
    const id = activeIdRef.current;
    if (!id) return;
    activeIdRef.current = null;
    setStrokes((prev) => endStroke(prev, id));
  }, []);

  const handleUndo = useCallback(() => {
    const { state, removed } = undoStroke(strokes);
    if (!removed) return;
    setRedoStack((r) => [...r, removed]);
    setStrokes(state);
  }, [strokes]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const last = redoStack[redoStack.length - 1];
    setRedoStack(redoStack.slice(0, -1));
    setStrokes((prev) => redoStroke(prev, last));
  }, [redoStack]);

  const handleClear = useCallback(() => {
    setRedoStack([]);
    setStrokes((prev) => clearStrokes(prev));
  }, []);

  const handleColor = useCallback((color) => {
    setTool((t) => selectTool(t, { tool: TOOL_PEN, color }));
  }, []);

  const handleWidth = useCallback((width) => {
    setTool((t) => selectTool(t, { width }));
  }, []);

  const handleEraser = useCallback(() => {
    setTool((t) => (t.tool === TOOL_ERASER ? selectTool(t, { tool: TOOL_PEN }) : eraserTool(t.width)));
  }, []);

  const handleClose = useCallback(() => {
    saverRef.current.flush().then(onClose);
  }, [onClose]);

  const canUndo = strokes.length > 0;
  const canRedo = redoStack.length > 0;
  const widthOptions = tool.tool === TOOL_ERASER ? ERASER_WIDTHS : PEN_WIDTHS;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Karalama Defteri</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Karalama defterini kapat" onPress={handleClose} hitSlop={12} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <View style={styles.toolRow}>
            <View style={styles.group}>
              {PEN_COLORS.map((color) => (
                <Pressable
                  key={color}
                  accessibilityRole="button"
                  accessibilityLabel={`Kalem rengi ${color}`}
                  accessibilityState={{ selected: tool.tool === TOOL_PEN && tool.color === color }}
                  onPress={() => handleColor(color)}
                  style={[styles.swatch, { backgroundColor: color }, tool.tool === TOOL_PEN && tool.color === color && styles.swatchActive]}
                />
              ))}
            </View>
            <View style={styles.group}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tool.tool === TOOL_ERASER ? 'Kaleme geç' : 'Silgi'}
                accessibilityState={{ selected: tool.tool === TOOL_ERASER }}
                onPress={handleEraser}
                style={[styles.chip, tool.tool === TOOL_ERASER && styles.chipActive]}
              >
                <Text style={[styles.chipText, tool.tool === TOOL_ERASER && styles.chipTextActive]}>Silgi</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.widthRow}>
            {widthOptions.map((width) => (
              <Pressable
                key={width}
                accessibilityRole="button"
                accessibilityLabel={`Kalınlık ${width}`}
                accessibilityState={{ selected: tool.width === width }}
                onPress={() => handleWidth(width)}
                style={[styles.widthChip, tool.width === width && styles.widthChipActive]}
              >
                <View style={[styles.widthDot, { width: Math.min(18, width + 4), height: Math.min(18, width + 4) }]} />
              </Pressable>
            ))}
          </View>

          <View style={styles.actionsRow}>
            <Pressable accessibilityRole="button" accessibilityLabel="Son çizimi geri al" accessibilityState={{ disabled: !canUndo }} disabled={!canUndo} onPress={handleUndo} style={[styles.actionBtn, !canUndo && styles.actionBtnDisabled]}>
              <Text style={styles.actionText}>Geri al</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Geri alınanı ileri al" accessibilityState={{ disabled: !canRedo }} disabled={!canRedo} onPress={handleRedo} style={[styles.actionBtn, !canRedo && styles.actionBtnDisabled]}>
              <Text style={styles.actionText}>İleri al</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Karalamayı temizle" accessibilityState={{ disabled: !canUndo }} disabled={!canUndo} onPress={handleClear} style={[styles.actionBtn, !canUndo && styles.actionBtnDisabled]}>
              <Text style={styles.actionText}>Temizle</Text>
            </Pressable>
          </View>

          <ScratchPad
            strokes={strokes}
            enabled
            onStart={handleStart}
            onActive={handleMove}
            onEnd={handleEnd}
            style={styles.canvas}
          />
          <Text style={styles.hint}>Parmakla çizim yap; yanıt ekranından çıkınca bu soruya ait karalama kaydedilir.</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(48, 42, 54, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    paddingBottom: 26,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 16, fontWeight: '800', color: C.ink },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 14, fontWeight: '800', color: C.primary },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: { borderColor: C.accent },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: C.primarySoft,
  },
  chipActive: { backgroundColor: C.primary },
  chipText: { fontSize: 12, fontWeight: '800', color: C.primary },
  chipTextActive: { color: '#FFFFFF' },
  widthRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  widthChip: {
    width: 40,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.card,
    borderWidth: 2,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widthChipActive: { borderColor: C.accent },
  widthDot: { backgroundColor: C.ink, borderRadius: 9 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    backgroundColor: C.card,
    alignItems: 'center',
  },
  actionBtnDisabled: { opacity: 0.4 },
  actionText: { fontSize: 13, fontWeight: '800', color: C.primary },
  canvas: {
    height: 320,
    marginTop: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  hint: { fontSize: 11, color: C.faint, marginTop: 10, lineHeight: 16 },
});
