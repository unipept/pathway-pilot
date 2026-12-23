import koMap from "../mappings/KoMap";
import { Compound } from "./annotations/Compound";
import { EcNumber } from "./annotations/EcNumber";
import { KeggMap } from "./annotations/KeggMap";
import { KoNumber } from "./annotations/KoNumber";
import { Reaction } from "./annotations/Reaction";

const koRegex: RegExp = /K\d{5}/;       /* Regex for KO numbers */
const cpdRegex: RegExp = /C\d{5}/;      /* Regex for compound numbers */
const rnRegex: RegExp = /R\d{5}/;       /* Regex for reaction numbers */
const mapRegex: RegExp = /map\d{5}:/;   /* Regex for map numbers */
const ecRegex: RegExp = /^((\d+|-)\.){3}(\d+|-)$/;  /* Regex for EC numbers */

export default class NodeInformation {
    private ecNumbers: EcNumber[];      /* EC numbers */
    private koNumbers: KoNumber[];      /* KO numbers */
    private reactions: Reaction[];      /* Reactions */
    private compounds: Compound[];      /* Compounds */
    private keggMaps: KeggMap[];        /* Kegg maps */

    constructor(
        title: string                   /* Title of the node */
    ) {
        this.ecNumbers = [];
        this.koNumbers = [];
        this.reactions = [];
        this.compounds = [];
        this.keggMaps  = [];

        this.parseTitle(title);
        this.addLinkedEcNumbers();
    }

    private parseTitle(title: string): void {
        const items = title.trim().split(',').flatMap(item => item.trim().split(' '));

        for (const item of items) {
            const id = item.trim();

            if (koRegex.test(id)) {
                this.koNumbers.push({ id: id, name: 'TODO' });
            } else if (cpdRegex.test(id)) {
                this.compounds.push({ id: id, name: 'TODO' });
            } else if (rnRegex.test(id)) {
                this.reactions.push({ id: id });
            } else if (mapRegex.test(id)) {
                this.keggMaps.push({ id: id, name: 'TODO' });
            } else if (ecRegex.test(id)) {
                this.addEcNumber({ id: id });
            }
        }
    }

    /**
     * Adds the EC numbers linked to the KO numbers, if the title has no complete EC number.
     *
     * A KO number can have more EC numbers than the one on its box. K16305, for example, has
     * 2.2.1.11 and 4.1.2.13, and KEGG draws a box for each. With both numbers on both boxes,
     * a box would also light up for the enzyme of the other box.
     */
    private addLinkedEcNumbers(): void {
        const own = this.ecNumbers.map(ec => ec.id);

        if (own.some(ec => !ec.includes('-'))) {
            return;
        }

        for (const ec of this.koNumbers.flatMap(ko => koMap.get(ko.id)?.ecNumbers ?? [])) {
            // An incomplete number, such as 1.1.1.-, only allows the numbers that start with 1.1.1.
            if (own.length === 0 || own.some(o => ec.startsWith(o.split('-')[0]))) {
                this.addEcNumber({ id: ec });
            }
        }
    }

    private addEcNumber(ecNumber: EcNumber): void {
        if (!this.ecNumbers.map(e => e.id).includes(ecNumber.id)) {
            this.ecNumbers.push(ecNumber);
        }
    }
}
