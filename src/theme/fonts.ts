import ArchivoBold from '../../assets/fonts/ArchivoBold.ttf';
import ArchivoRegular from '../../assets/fonts/ArchivoRegular.ttf';
import ArchivoSemi from '../../assets/fonts/ArchivoSemi.ttf';
import ArchivoTitle from '../../assets/fonts/ArchivoTitle.ttf';

export const FONTS = { ArchivoRegular, ArchivoSemi, ArchivoBold, ArchivoTitle };
export type FontName = keyof typeof FONTS;
