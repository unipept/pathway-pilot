import { describe, expect, it } from 'vitest';

import { parseKgml } from '../../src/parsers/KgmlParser';

// The entries have the format of KEGG, but the pathway is made up.
const compound = (id: number, place: string) => entry(id, 'compound', 'circle', place);
const box = (id: number, place: string) => entry(id, 'reaction', 'rectangle', place);
const map = (id: number, place: string) => entry(id, 'map', 'roundrectangle', place);

const entry = (id: number, type: string, shape: string, place: string) => {
    const [ x, y ] = place.split(',');
    return `<entry id="${id}" name="-" type="${type}" link="https://www.kegg.jp/-">
        <graphics name="-" fgcolor="#000000" type="${shape}" x="${x}" y="${y}" width="46" height="17"/>
    </entry>`;
};

const reaction = (id: number, type: string, substrates: number[], products: number[]) =>
    `<reaction id="${id}" name="rn:R00299" type="${type}">
        ${substrates.map(s => `<substrate id="${s}" name="cpd:C00001"/>`).join('')}
        ${products.map(p => `<product id="${p}" name="cpd:C00001"/>`).join('')}
    </reaction>`;

const maplink = (entry1: number, entry2: number, compound: number) =>
    `<relation entry1="${entry1}" entry2="${entry2}" type="maplink">
        <subtype name="compound" value="${compound}"/>
    </relation>`;

const kgml = (...elements: string[]) => `<?xml version="1.0"?>
    <!DOCTYPE pathway SYSTEM "https://www.kegg.jp/kegg/xml/KGML_v0.7.2_.dtd">
    <pathway name="path:rn00010" org="rn" number="00010">${elements.join('\n')}</pathway>`;

const places = [ '100,50', '150,50', '200,50', '250,50', '200,90' ];

describe('parseKgml', () => {
    it('links a step to the shapes at the same places, and not to the ids in the file', () => {
        const file = kgml(
            compound(33, '100,50'), box(35, '150,50'), compound(37, '200,50'), box(38, '250,50'), compound(39, '200,90'),
            reaction(35, 'irreversible', [ 33 ], [ 37 ]),
            reaction(38, 'reversible', [ 37, 39 ], [ 33 ])
        );

        expect(parseKgml(file, places).steps).toEqual([
            { nodes: [ 1 ], substrates: [ 0 ], products: [ 2 ], direction: 'forward' },
            { nodes: [ 3 ], substrates: [ 2, 4 ], products: [ 0 ], direction: 'both' },
        ]);
    });

    it('gives every part of a line that has more than one', () => {
        const file = kgml(
            compound(1, '100,50'), compound(2, '200,50'),
            `<entry id="3" name="rn:R00299" type="reaction">
                <graphics name="R00299" type="line" coords="104,50,150,50"/>
                <graphics name="R00299" type="line" coords="150,50,196,50"/>
            </entry>`,
            reaction(3, 'irreversible', [ 1 ], [ 2 ])
        );

        expect(parseKgml(file, [ ...places, '104,50,150,50', '150,50,196,50' ]).steps).toEqual([
            { nodes: [ 5, 6 ], substrates: [ 0 ], products: [ 2 ], direction: 'forward' },
        ]);
    });

    it('leaves out a step of which the box or all substrates are not on the map', () => {
        const file = kgml(
            compound(1, '100,50'), compound(2, '200,50'), compound(3, '999,999'), box(4, '150,50'), box(5, '888,888'),
            reaction(4, 'irreversible', [ 3 ], [ 2 ]),
            reaction(5, 'irreversible', [ 1 ], [ 2 ])
        );

        expect(parseKgml(file, places).steps).toEqual([]);
    });

    it('links the box of another map once to the compound that is in both', () => {
        const file = kgml(
            compound(1, '100,50'), box(2, '150,50'), map(3, '200,90'), map(4, '250,50'), compound(5, '200,50'),
            maplink(2, 3, 1),
            maplink(3, 2, 1),
            maplink(3, 4, 1),
            '<relation entry1="2" entry2="3" type="ECrel"><subtype name="compound" value="5"/></relation>'
        );

        expect(parseKgml(file, places).links).toEqual([
            { node: 4, compound: 0 },
            { node: 3, compound: 0 },
        ]);
    });

    it('gives nothing for an empty file, which a map without reactions has', () => {
        expect(parseKgml('', places)).toEqual({ steps: [], links: [] });
    });
});
