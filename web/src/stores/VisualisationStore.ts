import Pathway from "@/logic/entities/Pathway";
import Taxon from "@/logic/entities/Taxon";
import { defineStore } from "pinia";
import {ref, reactive} from "vue";
import { API_BASE_URL } from "@/logic/constants/ApiConstants";

const useVisualisationStore = defineStore('visualisationStore', () => {
    // Keep track of already fetched pathways
    const pathwayData = reactive<Map<string, Promise<any>>>(new Map());

    // Currently selected pathway
    const pathway = ref<Pathway | undefined>(undefined);

    // Its map, as soon as it is loaded
    const pngUrl = ref<string | undefined>(undefined);
    const areas  = ref<any[]>([]);
    const failed = ref<boolean>(false);

    // Currently highlighted groups
    const highlightedItems = ref<number[]>([]);

    const setPathway = async (newPathway: Pathway | undefined) => {
        pathway.value = newPathway;
        pngUrl.value = undefined;
        failed.value = false;

        const id = newPathway?.id;
        if (!id) {
            return;
        }

        if (!pathwayData.has(id)) {
            pathwayData.set(id, fetch(
                `${API_BASE_URL}/pathway/${id}`
            ).then(res => res.ok ? res.json() : Promise.reject(new Error(`No ${id}: ${res.status}`))).catch(() => {
                // Try again the next time
                pathwayData.delete(id);
            }));
        }

        const data = await pathwayData.get(id);

        // Another pathway was selected in the meantime
        if (id !== pathway.value?.id) {
            return;
        }

        failed.value = !data;
        pngUrl.value = data?.image;
        areas.value  = data?.nodes.map((node: any, i: number) => ({ ...node, id: i })) ?? [];
    }

    const setHighlightedItems = (items: number[]) => {
        highlightedItems.value = items;
    }

    const reset = () => {
        setPathway(undefined);
        highlightedItems.value = [];

        pathwayData.clear();
    }

    return {
        pathway,
        pngUrl,
        areas,
        failed,
        highlightedItems,
        setPathway,
        setHighlightedItems,
        reset
    };
});

export default useVisualisationStore;
