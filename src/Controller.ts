/*!
Copyright (c) Jesse G. Donat and contributors. Licensed under the MIT License.

This notice may not be removed or altered from any source distribution.
*/

import { GeneratorInterface2D } from "./Generators/GeneratorInterface2D";
import { GeneratorOption } from "./Generators/GeneratorOption";
import { SvgRenderer } from "./Renderers/SvgRenderer";
import { RendererInterface } from "./Renderers/RendererInterface";
import { Circle } from "./Generators/Circle";
import { Oval, OvalModes } from "./Generators/Oval";
import { Polygon } from "./Generators/Polygon";
import { StateHandler } from "./State";

export interface Control<T extends HTMLElement = HTMLElement> {
	element: T;
	label: string | null;
	group: string;
	output?: HTMLOutputElement;
}

export interface ControlAwareInterface {
	getControls(): Control[];
}

export function isControlAwareInterface(o: any): o is ControlAwareInterface {
	return o && typeof o.getControls === "function";
}

export class InfoControl implements Control<HTMLOutputElement> {
	public element: HTMLOutputElement = document.createElement("output");

	constructor(
		public group: string,
		public label: string | null,
	) {}

	public setValue(value: string) {
		this.element.value = value;
	}
}

export function makeButtonControl(
	group: string,
	label: string | null,
	text: string,
	onClick: (e: MouseEvent) => void,
): Control<HTMLButtonElement> {
	const button = document.createElement("button");
	button.innerText = text;

	button.addEventListener("click", onClick);

	return {
		element: button,
		label,
		group,
	};
}

export function makeInputControl(
	group: string,
	label: string | null,
	type: string,
	value: string | number,
	onAlter: (val: string) => void,
	attributes?: Partial<HTMLInputElement>,
): Control<HTMLInputElement> {
	const controlElm = document.createElement("input");

	if (attributes) {
		Object.assign(controlElm, attributes);
	}

	controlElm.type = type;
	controlElm.value = `${value}`;

	let timeout: ReturnType<typeof setTimeout>;
	const handler = () => {
		clearTimeout(timeout);
		timeout = setTimeout(() => {
			onAlter(controlElm.value);
		}, 50);
	};
	controlElm.addEventListener("change", handler);
	controlElm.addEventListener("keyup", handler);
	controlElm.addEventListener("input", handler);

	return {
		label,
		group,
		element: controlElm,
	};
}

export class MainController {
	private stateMananger = new StateHandler();

	private generator: GeneratorInterface2D;

	private shapeControlElm = document.createElement("select");

	private pendingOptionChanges = new Set<() => void>();

	private pendingOptionInputs = new Set<HTMLInputElement>();

	private optionInputs = new Map<
		string,
		{ input: HTMLInputElement; output?: HTMLOutputElement }
	>();

	private renderer: RendererInterface;

	constructor(
		private controls: HTMLElement,
		private result: HTMLElement,
	) {
		const svgState = this.stateMananger.get("svgRenderer", {
			scale: 500,
		});
		const svgRenderer = new SvgRenderer(svgState.get("scale"));
		this.renderer = svgRenderer;

		svgRenderer.changeEmitter.add((e) => {
			svgState.set("scale", e.scale);
		});

		const circleState = this.stateMananger.get("circle", {
			mode: OvalModes.thick,
			width: 13,
			height: 13,
			force: true,
		});
		const ovalState = this.stateMananger.get("oval", {
			mode: circleState.get("mode"),
			width: circleState.get("width"),
			height: circleState.get("height"),
		});
		const polygonState = this.stateMananger.get("polygon", {
			sides: 3,
			sideLength: 10,
			rotation: 0,
		});
		const shapeState = this.stateMananger.get("shape", {
			type: circleState.get("force") ? "Circle" : "Oval",
		});

		const circle = new Circle(circleState.get("width"), circleState.get("mode"));
		const oval = new Oval(
			ovalState.get("width"),
			ovalState.get("height"),
			ovalState.get("mode"),
		);
		const polygon = new Polygon(
			polygonState.get("sides"),
			polygonState.get("sideLength"),
			polygonState.get("rotation"),
		);
		const generators: Record<string, { generator: GeneratorInterface2D; reset: () => void }> = {
			Circle: {
				generator: circle,
				reset: () => {
					circleState.set("width", 5);
					circleState.set("height", 5);
				},
			},
			Oval: {
				generator: oval,
				reset: () => {
					ovalState.set("width", 5);
					ovalState.set("height", 5);
				},
			},
			Polygon: {
				generator: polygon,
				reset: () => polygonState.set("sideLength", 5),
			},
		};

		circle.changeEmitter.add((state) => {
			circleState.set("mode", state.mode);
			circleState.set("width", state.width);
			circleState.set("height", state.height);
		});
		oval.changeEmitter.add((state) => {
			ovalState.set("mode", state.mode);
			ovalState.set("width", state.width);
			ovalState.set("height", state.height);
		});
		polygon.changeEmitter.add((state) => {
			polygonState.set("sides", state.sides);
			polygonState.set("sideLength", state.sideLength);
			polygonState.set("rotation", state.rotation);
		});

		for (const [name, { generator }] of Object.entries(generators)) {
			const option = document.createElement("option");
			option.value = name;
			option.innerText = name;
			this.shapeControlElm.appendChild(option);
			generator.changeEmitter.add(() => {
				if (this.generator === generator) {
					this.updateOptionInputs();
					this.render();
				}
			});
		}
		this.shapeControlElm.value = generators[shapeState.get("type")]
			? shapeState.get("type")
			: "Circle";
		this.generator = generators[this.shapeControlElm.value].generator;
		this.shapeControlElm.addEventListener("change", () => {
			for (const flush of this.pendingOptionChanges) {
				flush();
			}
			this.generator = generators[this.shapeControlElm.value].generator;
			shapeState.set("type", this.shapeControlElm.value);
			this.renderControls();
			this.render();
			this.shapeControlElm.focus();
		});
		this.renderer.changeEmitter.add(() => {
			this.render();
		});

		const bounds = this.generator.getBounds();
		const w = bounds.maxX - bounds.minX;
		const h = bounds.maxY - bounds.minY;

		if (w * h > 200 * 200) {
			// @todo make it's own class/control
			const dlg = document.createElement("dialog");
			dlg.innerText = `Do you want to re-render the saved ${w} x ${h} shape? This may take a while or freeze.`;

			const frm = document.createElement("form");
			frm.method = "dialog";

			const btnYes = document.createElement("button");
			btnYes.value = "yes";
			btnYes.innerText = "Yes";

			const btnNo = document.createElement("button");
			btnNo.innerText = "No";
			btnNo.value = "no";

			frm.appendChild(btnYes);
			frm.appendChild(btnNo);
			frm.style.padding = "1em";
			frm.style.display = "flex";
			frm.style.columnGap = "1em";

			dlg.appendChild(frm);

			dlg.addEventListener("close", () => {
				if (dlg.returnValue === "yes") {
					this.renderControls();
					this.render();
				} else {
					generators[this.shapeControlElm.value].reset();
					window.location.reload();
				}
			});

			result.appendChild(dlg);
			dlg.showModal();
			return;
		}

		this.renderControls();
		this.render();

		this.makeResultDraggable();
	}

	private makeResultDraggable() {
		let isDown = false;
		const el = this.result;

		el.style.cursor = "grab";
		el.style.userSelect = "none";
		// el.style.touchAction = "none";

		el.addEventListener("pointerdown", (e: PointerEvent) => {
			const target = e.target as HTMLElement | SVGElement | null;
			if (target && target.classList.contains("filled")) {
				return;
			}

			if (e.pointerType !== "mouse") return;
			isDown = true;
			el.setPointerCapture(e.pointerId);
			el.style.cursor = "grabbing";
		});

		el.addEventListener("pointermove", (e: PointerEvent) => {
			if (!isDown) return;
			el.scrollBy(-e.movementX, -e.movementY);
		});

		const endDrag = (e: PointerEvent) => {
			if (e.pointerType !== "mouse" || !isDown) return;
			isDown = false;
			if (el.hasPointerCapture(e.pointerId)) {
				el.releasePointerCapture(e.pointerId);
			}
			el.style.cursor = "grab";
		};

		el.addEventListener("pointerup", endDrag);
		el.addEventListener("pointercancel", endDrag);
	}

	private renderControls() {
		this.controls.innerHTML = "";
		this.optionInputs.clear();

		const controlGroups: { [key: string]: Control[] } = {
			Shape: [{ element: this.shapeControlElm, label: "Shape", group: "Shape" }],
		};

		const generatorControls = this.generator
			.getOptions()
			.map((option) => this.makeOptionControl(option));
		const rendererControls = isControlAwareInterface(this.renderer)
			? this.renderer.getControls()
			: [];
		for (const c of [...generatorControls, ...rendererControls]) {
			if (!controlGroups[c.group]) {
				controlGroups[c.group] = [];
			}

			controlGroups[c.group].push(c);
		}

		for (const group in controlGroups) {
			if (!controlGroups.hasOwnProperty(group)) {
				continue;
			}

			const groupElm = document.createElement("fieldset");
			const legend = document.createElement("legend");
			legend.innerText = group;
			groupElm.appendChild(legend);

			for (const c of controlGroups[group]) {
				const labelElm = document.createElement("label");
				groupElm.appendChild(labelElm);

				if (c.label) {
					labelElm.innerText = c.label;
				}

				labelElm.appendChild(c.element);
				if (c.output) labelElm.appendChild(c.output);
			}

			this.controls.appendChild(groupElm);
		}
	}

	private makeOptionControl(option: GeneratorOption): Control {
		if (option.type === "choice") {
			const select = document.createElement("select");
			for (const value of option.choices) {
				const choice = document.createElement("option");
				choice.value = value;
				choice.innerText = value;
				select.appendChild(choice);
			}
			select.value = option.value;
			select.addEventListener("change", () => option.onChange(select.value));
			return { element: select, group: option.group, label: option.label };
		}

		const input = document.createElement("input");
		input.type = option.control === "slider" ? "range" : "number";
		if (option.min !== undefined) input.min = String(option.min);
		if (option.max !== undefined) input.max = String(option.max);
		if (option.step !== undefined) input.step = String(option.step);
		input.value = String(option.value);
		input.setAttribute("aria-label", option.label);
		const output = option.showValue ? document.createElement("output") : undefined;
		if (output) output.value = this.formatOptionValue(option.value);
		this.optionInputs.set(option.id, { input, output });

		let timeout: ReturnType<typeof setTimeout>;
		const flush = () => {
			clearTimeout(timeout);
			this.pendingOptionChanges.delete(flush);
			this.pendingOptionInputs.delete(input);
			if (input.value !== "" && input.validity.valid) {
				option.onChange(Number(input.value));
			}
		};
		const handler = () => {
			if (output) output.value = this.formatOptionValue(Number(input.value));
			clearTimeout(timeout);
			this.pendingOptionChanges.add(flush);
			this.pendingOptionInputs.add(input);
			timeout = setTimeout(flush, 50);
		};
		input.addEventListener("change", handler);
		input.addEventListener("keyup", handler);
		input.addEventListener("input", handler);
		return { element: input, group: option.group, label: option.label, output };
	}

	private updateOptionInputs(): void {
		for (const option of this.generator.getOptions()) {
			if (option.type !== "number") continue;
			const control = this.optionInputs.get(option.id);
			if (!control) continue;
			if (option.min !== undefined) control.input.min = String(option.min);
			if (option.max !== undefined) control.input.max = String(option.max);
			if (option.step !== undefined) control.input.step = String(option.step);
			if (
				control.input !== document.activeElement &&
				!this.pendingOptionInputs.has(control.input)
			) {
				control.input.value = String(option.value);
				if (control.output) control.output.value = this.formatOptionValue(option.value);
			}
		}
	}

	private formatOptionValue(value: number): string {
		return String(Math.round(value * 100) / 100);
	}

	private render() {
		this.renderer.render(this.result, this.generator);
	}
}
