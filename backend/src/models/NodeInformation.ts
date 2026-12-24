import compoundMap from "../mappings/CompoundMap";
import koMap from "../mappings/KoMap";
import pathwayMap from "../mappings/PathwayMap";
import { Compound } from "./annotations/Compound";
import { EcNumber } from "./annotations/EcNumber";
import { KeggMap } from "./annotations/KeggMap";
import { KoNumber } from "./annotations/KoNumber";
import { Reaction } from "./annotations/Reaction";

const koRegex: RegExp = /^K\d{5}$/;     /* Regex for KO numbers */
const cpdRegex: RegExp = /^C\d{5}$/;    /* Regex for compound numbers */
const rnRegex: RegExp = /^R\d{5}$/;     /* Regex for reaction numbers */
const mapRegex: RegExp = /^map\d{5}$/;  /* Regex for map numbers */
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

    /**
     * Whether the node is an enzyme, or a reaction of which the enzyme is not known
     */
    public isEnzyme(): boolean {
        return this.ecNumbers.length > 0 || this.reactions.length > 0;
    }

    private parseTitle(title: string): void {
        // KEGG writes 'K22229 (K22229)' for a KO number without a symbol, and
        // 'map00010: Glycolysis' for a map, so brackets and colons are not part of an id
        const ids = new Set(title.split(/[\s,:()]+/));

        for (const id of ids) {
            if (koRegex.test(id)) {
                this.koNumbers.push({ id: id, name: koMap.get(id)?.names[0] ?? '' });
            } else if (cpdRegex.test(id)) {
                this.compounds.push({ id: id, name: compoundMap.get(id)?.names[0] ?? '' });
            } else if (rnRegex.test(id)) {
                this.reactions.push({ id: id });
            } else if (mapRegex.test(id)) {
                this.keggMaps.push({ id: id, name: pathwayMap.get(id)?.name ?? '' });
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
