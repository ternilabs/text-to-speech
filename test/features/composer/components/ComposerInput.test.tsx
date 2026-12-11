import { fireEvent, render, screen } from "@testing-library/preact";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  bulkCsvTextSignal,
  bulkFileNameSignal,
  bulkInputSourceSignal,
  bulkParseErrorSignal,
  bulkRowsSignal,
  modeSignal,
  textSignal,
} from "@/features/tts/signals";
import { setBulkInputSource } from "@/features/composer/csvInput";
import { ComposerInput } from "@/features/composer/components/ComposerInput";

const queryCsvFormatNote = () =>
  screen.queryByText((_, element) =>
    Boolean(element?.classList.contains("bulk-toolbar-note") && element.textContent?.includes("CSV format")),
  );

const resetSignals = () => {
  modeSignal.value = "single";
  textSignal.value = "";
  bulkInputSourceSignal.value = "import";
  bulkCsvTextSignal.value = "";
  bulkFileNameSignal.value = "";
  bulkParseErrorSignal.value = null;
  bulkRowsSignal.value = [];
};

describe("ComposerInput", () => {
  beforeEach(() => {
    resetSignals();
  });

  it("renders the single text workspace and updates textSignal", () => {
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    const input = screen.getByPlaceholderText("Enter text to convert to speech...") as HTMLTextAreaElement;
    fireEvent.input(input, { target: { value: "Hello from composer" } });

    expect(textSignal.value).toBe("Hello from composer");
  });

  it("shows character count and enforces 1000 character limit in single mode", () => {
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    const textarea = screen.getByPlaceholderText("Enter text to convert to speech...") as HTMLTextAreaElement;
    fireEvent.input(textarea, { target: { value: "Hello" } });

    expect(screen.getByText("5 / 1000")).toBeTruthy();
  });

  it("truncates input at 1000 characters", () => {
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    const textarea = screen.getByPlaceholderText("Enter text to convert to speech...") as HTMLTextAreaElement;
    const manyChars = "x".repeat(1010);
    fireEvent.input(textarea, { target: { value: manyChars } });

    expect(textSignal.value.length).toBeLessThanOrEqual(1000);
    expect(screen.getByText("1000 / 1000")).toBeTruthy();
  });

  it("has maxLength attribute on textarea to prevent typing beyond limit", () => {
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    const textarea = screen.getByPlaceholderText("Enter text to convert to speech...") as HTMLTextAreaElement;

    expect(textarea.getAttribute("maxLength")).toBe("1000");
  });

  it("starts generation on Ctrl+Enter or Cmd+Enter only when generation is allowed", () => {
    const onGenerate = vi.fn();
    const { rerender } = render(<ComposerInput isBusy={false} canGenerate onGenerate={onGenerate} />);
    const textarea = screen.getByPlaceholderText("Enter text to convert to speech...");

    expect(fireEvent.keyDown(textarea, { key: "Enter" })).toBe(true);
    expect(onGenerate).not.toHaveBeenCalled();

    expect(fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true })).toBe(false);
    expect(fireEvent.keyDown(textarea, { key: "Enter", metaKey: true })).toBe(false);
    expect(onGenerate).toHaveBeenCalledTimes(2);

    rerender(<ComposerInput isBusy={false} canGenerate={false} onGenerate={onGenerate} />);
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    expect(onGenerate).toHaveBeenCalledTimes(2);
  });

  it("renders CSV import by default in bulk mode", () => {
    modeSignal.value = "bulk";

    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(screen.getByText((content) => content.includes("Drop a CSV file here"))).toBeTruthy();
    expect(screen.getByText("0 / 50 rows")).toBeTruthy();
  });

  it("shows CSV format guidance in bulk import mode", () => {
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "import";

    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(queryCsvFormatNote()).toBeTruthy();
    expect(screen.getByText("id,text")).toBeTruthy();
    expect(screen.getByText('intro,"Hello from TerniLabs"')).toBeTruthy();
  });

  it("shows CSV format guidance in bulk paste mode", () => {
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "paste";

    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(queryCsvFormatNote()).toBeTruthy();
    expect(screen.getByText("id,text")).toBeTruthy();
    expect(screen.getByText('intro,"Hello from TerniLabs"')).toBeTruthy();
  });

  it("does not show CSV format guidance in single mode", () => {
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(queryCsvFormatNote()).toBeNull();
    expect(screen.queryByText("id,text")).toBeNull();
  });

  it("shows imported CSV summary state", () => {
    modeSignal.value = "bulk";
    bulkFileNameSignal.value = "clips.csv";
    bulkRowsSignal.value = [{ rowIndex: 1, id: "intro", text: "Hello" }];
    bulkParseErrorSignal.value = "CSV warning";

    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(screen.getByText((content) => content.includes("You have selected filename clips.csv"))).toBeTruthy();
    expect(screen.getByText("1 / 50 rows")).toBeTruthy();
  });

  it("ignores a CSV dropped on the import box while busy", async () => {
    modeSignal.value = "bulk";
    bulkFileNameSignal.value = "first.csv";
    const firstRows = [{ rowIndex: 1, id: "intro", text: "Hello" }];
    bulkRowsSignal.value = firstRows;

    const { container } = render(<ComposerInput isBusy canGenerate={false} onGenerate={vi.fn()} />);
    const file = new File(["id,text\nother,Replaced row\n"], "second.csv", { type: "text/csv" });
    fireEvent.drop(container.querySelector("#bulk-panel")!, { dataTransfer: { files: [file] } });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(bulkFileNameSignal.value).toBe("first.csv");
    expect(bulkRowsSignal.value).toEqual(firstRows);
  });

  it("renders pasted CSV input when import is disabled", () => {
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "paste";

    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    const input = screen.getByPlaceholderText("Paste CSV rows with id,text columns...") as HTMLTextAreaElement;
    fireEvent.input(input, { target: { value: "id,text\nintro,Hello" } });

    expect(bulkCsvTextSignal.value).toBe("id,text\nintro,Hello");
    expect(bulkRowsSignal.value).toEqual([{ rowIndex: 1, id: "intro", text: "Hello" }]);
    expect(bulkParseErrorSignal.value).toBeNull();
  });

  it("renders a clean paste input after switching away from imported CSV state", () => {
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "import";
    bulkFileNameSignal.value = "clips.csv";
    bulkRowsSignal.value = [{ rowIndex: 1, id: "intro", text: "Hello world" }];
    bulkParseErrorSignal.value = "Old import warning";

    setBulkInputSource("paste");
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(screen.getByPlaceholderText("Paste CSV rows with id,text columns...")).toBeTruthy();
    expect(screen.getByText("0 / 50 rows")).toBeTruthy();
    expect(screen.queryByText("clips.csv")).toBeNull();
    expect(screen.queryByText("Old import warning")).toBeNull();
  });

  it("renders a clean import dropzone after switching away from pasted CSV state", () => {
    modeSignal.value = "bulk";
    bulkInputSourceSignal.value = "paste";
    bulkCsvTextSignal.value = "id,text\nintro,Hello world";
    bulkFileNameSignal.value = "Pasted CSV";
    bulkRowsSignal.value = [{ rowIndex: 1, id: "intro", text: "Hello world" }];
    bulkParseErrorSignal.value = "Old paste warning";

    setBulkInputSource("import");
    render(<ComposerInput isBusy={false} canGenerate={false} onGenerate={vi.fn()} />);

    expect(screen.getByText((content) => content.includes("Drop a CSV file here"))).toBeTruthy();
    expect(screen.getByText("0 / 50 rows")).toBeTruthy();
    expect(screen.queryByText("Pasted CSV")).toBeNull();
    expect(screen.queryByText("Old paste warning")).toBeNull();
  });
});
