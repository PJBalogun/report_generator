'use client';
import { PDFViewer } from '@react-pdf/renderer';
import { ReportDocument } from './ReportDocument';

export default function PDFViewerComponent({ data }: { data: any }) {
  return (
    <PDFViewer style={{ width: '100%', height: '85vh' }} showToolbar={true}>
      <ReportDocument data={data} />
    </PDFViewer>
  );
}