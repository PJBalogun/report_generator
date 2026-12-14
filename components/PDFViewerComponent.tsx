'use client';
import { PDFDownloadLink, PDFViewer, pdf } from '@react-pdf/renderer';
import { ReportDocument } from './ReportDocument';
import { RemarkLevel, Result } from '../lib/database';

type PDFViewerData = {
  schoolName: string;
  className: string;
  studentName: string;
  termName: string;
  session: string;
  scores: Result;
  remarks: string;
  remarkLevel: RemarkLevel;
  projectDefaults: {
    projects: {
      id: string;
      classId: string;
      title: string;
      desc: string;
      achievement: string;
    }[];
    images: string[];
  };
};

export default function PDFViewerComponent({ data }: { data: PDFViewerData }) {
  const fileName = `${data.studentName || 'Student'}-YEP-Report.pdf`
    .replace(/[^a-z0-9.-]+/gi, '-')
    .replace(/(^-|-$)/g, '');
  const document = <ReportDocument data={data} />;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '8px 12px', background: '#111827', display: 'flex', justifyContent: 'flex-end' }}>
        <PDFDownloadLink
          document={document}
          fileName={fileName}
          style={{
            background: '#ffffff',
            borderRadius: 4,
            color: '#111827',
            fontSize: 12,
            fontWeight: 700,
            padding: '6px 10px',
            textDecoration: 'none',
          }}
        >
          {({ loading }) => (loading ? 'Preparing...' : `Download ${data.studentName}`)}
        </PDFDownloadLink>
      </div>
      <PDFViewer style={{ width: '100%', height: '85vh', flex: 1 }} showToolbar={true}>
        {document}
      </PDFViewer>
    </div>
  );
}

export async function createReportPdfBlob(data: PDFViewerData): Promise<Blob> {
  return pdf(<ReportDocument data={data} />).toBlob();
}
