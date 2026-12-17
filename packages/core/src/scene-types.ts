// Çözülmüş sahnenin tipleri (scene.ts'ten ayrıldı): renderer'ın gördüğü katmanlar, şekiller,
// kemikler. `evaluate` bunları üretir; renderer belge modelini bilmez.

import { type Mat2D, type Vec2 } from "@kare/geometry";

import { type BoneValues } from "./bones";

import { type CameraSettings } from "./document";
import type {
  TextContent,
  NoteContent,
  Contour,
  LayerTransform,
  ParticleShape,
  ShapeStyle,
  WarpMesh,
  MaskSettings,
  BlendMode,
  LayerEffects,
} from "./document";
import type { Id } from "./ids";

import { type BoneWeights } from "./weights";

import { type Particle } from "./particles";

export interface ResolvedShape {
  readonly id: Id;
  /** Katman koordinatında; `auto` noktaların kolları hesaplanmış olarak. */
  readonly contours: readonly Contour[];
  readonly style: ShapeStyle;
  /**
   * Çizgi açılmasıyla kırpılmış çizgi konturları (v1.5); yoksa çizgi `contours` ile çizilir.
   * Dolgu her zaman `contours`'tan.
   */
  readonly strokeContours?: readonly Contour[];
}

export interface ResolvedLayerBase {
  readonly id: Id;
  readonly parentId: Id | null;
  /** Katman ve tüm üst grupları görünürse `true`. */
  readonly visible: boolean;
  /**
   * Taslak (v1.14): katman ya da üst gruplarından biri taslak katmanı. Renderer çıktıda ve onion
   * skin'de çizmez, editörde soluk çizer.
   */
  readonly guide: boolean;
  /** Üst grupların saydamlığıyla çarpılmış. */
  readonly opacity: number;
  /** Bu karedeki kendi saydamlığı (üst gruplarınki ve aksiyon farkları hariç). */
  readonly ownOpacity: number;
  /**
   * Bu karedeki kendi dönüşümü (üst katmana göre), kanallardan; aksiyon farkları hariç.
   * Araçlar bunu yazar; aksiyonların katkısı `matrix`'e dahildir.
   */
  readonly transform: LayerTransform;
  /** Katman koordinatından dünya koordinatına. */
  readonly matrix: Mat2D;
  /**
   * Derinlik düzeltmesi (v1.10): katmanın (ya da üstünün) parallax değeri varsa `matrix`'in başına
   * eklenen dönüşüm (oranlanmış kamera × kameranın tersi). Yoksa alan yok.
   */
  readonly cameraFix?: Mat2D;
  /** Karışım modu ve efektler (v1.4); efekti yoksa `null`. */
  readonly blend: BlendMode;
  readonly effects: LayerEffects | null;
}

export interface ResolvedVectorLayer extends ResolvedLayerBase {
  readonly kind: "vector";
  /** Kemiğe bağlı noktalar kemikle taşınmış olarak. */
  readonly shapes: readonly ResolvedShape[];
  /**
   * Kemiklerden ve üst warp katmanlarından etkilenen noktaların bu karedeki dönüşümü (katman
   * koordinatında: kayıtlı/canlandırılmış konumdan görünen konuma; warp için noktadaki yerel
   * afin yaklaşım). Etkilenen nokta yoksa boş. Araçlar görünen konumu kayda çevirmek için
   * tersini kullanır.
   */
  readonly pointDeforms: ReadonlyMap<Id, Mat2D>;
  /**
   * Kemiklerden etkilenen noktaların ağırlıkları (katı bağlı nokta: kemiğine 1). Editör
   * ağırlıkları göstermek ve boyamak için kullanır; renderer bakmaz.
   */
  readonly boneWeights: ReadonlyMap<Id, BoneWeights>;
  /**
   * Aksiyonların noktalara eklediği konum farkları (katman koordinatında, kemik dönüşümünden
   * önce). Araçlar sürüklenen noktayı kaydederken bunu düşer.
   */
  readonly pointOffsets: ReadonlyMap<Id, Vec2>;
  /** Patch katmanı: şekilleri bir yama alanıdır, kendileri çizilmez. */
  readonly patch: boolean;
  /** Metin (v1.8); `reveal` bu karedeki görünen harf oranı. Metin katmanı değilse `null`. */
  readonly text: (TextContent & { readonly reveal: number }) | null;
  /** Not (v1.9); yalnızca editörde çizilir. Not katmanı değilse `null`. */
  readonly note: NoteContent | null;
}

/**
 * Bükülmüş resim: resmin (0,0)–(width,height) alanını `cols × rows` hücreye bölen ızgaranın
 * köşelerinin bükülmüş konumları (katman koordinatında, satır satır). Renderer her hücreyi iki
 * üçgen olarak dokulu çizer.
 */
export interface ImageMesh {
  readonly cols: number;
  readonly rows: number;
  readonly points: readonly Vec2[];
}

export interface ResolvedImageLayer extends ResolvedLayerBase {
  readonly kind: "image";
  readonly src: string;
  readonly width: number;
  readonly height: number;
  /** Üstünde etkin warp varsa bükülmüş ızgara; yoksa `null` (düz çizilir). */
  readonly mesh: ImageMesh | null;
  /**
   * Esnek bağlıysa (v2.14) ızgara noktalarının kemik ağırlıkları, ızgara sırasıyla (noktaların
   * kimliği `imageGridPointId`); Paint Weights bunları gösterir ve boyar.
   */
  readonly boneWeights?: readonly BoneWeights[];
  /** Raster katmanında (v2.0) görünen çizimin kimliği; resim katmanında alan yok. */
  readonly drawingId?: Id | null;
}

/** İç içe sembollerin en çok derinliği (v2.4); bozuk veride sonsuz iç içeliği de keser. */
export const MAX_SYMBOL_DEPTH = 8;

/** Bükülen resmin bir kenarındaki hücre sayısı (en büyüğü; diğer kenar orantılı). */
export const IMAGE_WARP_CELLS = 24;
/** Çizilen ağla bükülende (ADR 0089): ağ kol gibi ince parçaları izler, daha sık ızgara gerekir. */
export const IMAGE_NET_CELLS = 40;

/** Grubun kendisi çizilmez; dönüşümü için (ör. dönüştürme aracı) sahnede yer alır. */
export interface ResolvedGroupLayer extends ResolvedLayerBase {
  readonly kind: "group";
  /** Grup en alttaki katmanıyla maskeleniyorsa ayarları; yoksa `null`. */
  readonly mask: MaskSettings | null;
  /** Sembol örneği (v2.0) ise sembolün kimliği; içeriği `<örnek>/<katman>` kimlikleriyle gelir. */
  readonly symbolId?: Id;
}

/** Bir karede çözülmüş kemik. */
export interface ResolvedBone {
  readonly id: Id;
  readonly name: string;
  readonly parentId: Id | null;
  readonly color: string;
  readonly hidden: boolean;
  /** Bu karedeki son değerler (kanallar ve kısıtlar uygulanmış). */
  readonly values: BoneValues;
  /**
   * Kemiğin kendi değerleri (kanallardan ya da kayıttan), kısıtlar uygulanmadan. Araçlar ve
   * panel bunları yazar; kısıtın katkısı yazılan değere eklenmez.
   */
  readonly ownValues: BoneValues;
  /** Kemik koordinatından katman koordinatına, bu karede. */
  readonly matrix: Mat2D;
  /** Aynısı, kayıtlı değerlerle (dinlenme duruşu). */
  readonly restMatrix: Mat2D;
  /** Etkin olmayan kemik setinde (v1.7): gizli ve etkisiz. */
  readonly inactive?: boolean;
}

/** Kemikler çıktıda çizilmez; editör ve (ileride) bağlı şekiller için sahnede yer alır. */
export interface ResolvedBoneLayer extends ResolvedLayerBase {
  readonly kind: "bone";
  readonly bones: readonly ResolvedBone[];
}

/** Switch katmanının kendisi çizilmez; yalnızca seçili alt katmanı görünür. */
export interface ResolvedSwitchLayer extends ResolvedLayerBase {
  readonly kind: "switch";
  /** Bu karede görünen alt katman; alt katman yoksa `null`. */
  readonly activeChildId: Id | null;
}

/** Warp katmanının kendisi çizilmez; ızgarası editörde gösterilir ve düzenlenir. */
export interface ResolvedWarpLayer extends ResolvedLayerBase {
  readonly kind: "warp";
  /** Izgara, noktaları bu karedeki görünen konumlarında (kanallar ve aksiyonlarla). */
  readonly mesh: WarpMesh;
  /** Aksiyonların ızgara noktalarına eklediği konum farkları (araçlar kaydederken düşer). */
  readonly pointOffsets: ReadonlyMap<Id, Vec2>;
}

/** Parçacık katmanı (v2.24): bu karede yaşayan parçacıklar, katman koordinatında. */
export interface ResolvedParticleLayer extends ResolvedLayerBase {
  readonly kind: "particles";
  readonly shape: ParticleShape;
  readonly particles: readonly Particle[];
  /**
   * Çizim parçacık (v2.25): her parçacıkta çizilecek şekiller (kaynak katmanın koordinatında, bu
   * karedeki halleriyle), kutularının merkezi ve büyük kenarı. Parçacığın boyutu bu kenara
   * eşlenir: parçacık (x, y)'de, açısıyla döndürülmüş, boyut / kenar ölçekli çizilir.
   */
  readonly sprite?: ResolvedParticleSprite;
}

export interface ResolvedParticleSprite {
  readonly shapes: readonly ResolvedShape[];
  readonly center: Vec2;
  readonly size: number;
}

export type ResolvedLayer =
  | ResolvedVectorLayer
  | ResolvedImageLayer
  | ResolvedGroupLayer
  | ResolvedBoneLayer
  | ResolvedSwitchLayer
  | ResolvedWarpLayer
  | ResolvedParticleLayer;

/**
 * Belirli bir karede çözülmüş, çizilmeye hazır sahne. Renderer yalnızca bunu görür;
 * doküman modelini ve animasyon kanallarını bilmez.
 */
export interface ResolvedScene {
  readonly frame: number;
  readonly width: number;
  readonly height: number;
  /** Katman ağacı düzleştirilmiş, çizim sırasıyla (grup, alt katmanlarından önce gelir). */
  readonly layers: readonly ResolvedLayer[];
  /** İçe aktarılmış fırçaların görüntüleri: fırça kimliği → `src` (data URL). */
  readonly brushes: ReadonlyMap<Id, string>;
  /** Doku resimleri: doku kimliği → `src` (data URL). */
  readonly textures: ReadonlyMap<Id, string>;
  /**
   * Hareket bulanıklığı için önceki karelerin sahneleri (v1.4): `trails[k - 1]` = `frame - k`.
   * Yalnızca hareket bulanıklığı olan bir katman varsa doldurulur; 0. kareden öncesi yoktur.
   */
  readonly trails?: readonly ResolvedScene[];
  /** Kameranın bu karedeki değerleri (v1.10). */
  readonly camera: CameraSettings;
  /**
   * Dünyadan sayfaya kamera dönüşümü; kök katmanların üst matrisi. Kamera hareketsizken birim
   * matris.
   */
  readonly cameraMatrix: Mat2D;
}
