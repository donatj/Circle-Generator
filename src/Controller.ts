/*!
Copyright (c) Jesse G. Donat and contributors. Licensed under the MIT License.

This notice may not be removed or altered from any source distribution.
*/

import { GeneratorInterface2D } from "./Generators/GeneratorInterface2D";
import { ControlsRenderer } from "./ControlsRenderer";
import { SvgRenderer } from "./Renderers/SvgRenderer";
import { RendererInterface } from "./Renderers/RendererInterface";
import { Circle } from "./Generators/Circle";
import { Oval, OvalModes } from "./Generators/Oval";
import { Polygon } from "./Generators/Polygon";
import { StateHandler } from "./State";

export class MainController {
	private stateMananger = new StateHandler();

	private generator: GeneratorInterface2D;

	private controlsRenderer: ControlsRenderer;

	private renderer: RendererInterface;

	constructor(
		controls: HTMLElement,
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

		let selectedShape = generators[shapeState.get("type")] ? shapeState.get("type") : "Circle";
		this.generator = generators[selectedShape].generator;
		this.controlsRenderer = new ControlsRenderer(
			controls,
			Object.keys(generators),
			selectedShape,
			(shape) => {
				selectedShape = shape;
				this.generator = generators[shape].generator;
				shapeState.set("type", shape);
				this.controlsRenderer.render(this.generator, this.renderer);
				this.render();
			},
		);

		for (const { generator } of Object.values(generators)) {
			generator.changeEmitter.add(() => {
				if (this.generator === generator) {
					this.controlsRenderer.updateOptions(generator);
					this.render();
				}
			});
		}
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
					this.controlsRenderer.render(this.generator, this.renderer);
					this.render();
				} else {
					generators[selectedShape].reset();
					window.location.reload();
				}
			});

			result.appendChild(dlg);
			dlg.showModal();
			return;
		}

		this.controlsRenderer.render(this.generator, this.renderer);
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

	private render() {
		this.renderer.render(this.result, this.generator);
	}
}
