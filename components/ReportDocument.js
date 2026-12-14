import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image } from '@react-pdf/renderer';

// --- STYLES ---
const styles = StyleSheet.create({
  page: { padding: 30, fontSize: 10, fontFamily: 'Helvetica' },
  header: { textAlign: 'center', marginBottom: 10 },
  mainTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 4 },
  subTitle: { fontSize: 9, fontWeight: 'bold', marginBottom: 2, color: '#333' },
  studentInfoRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 5 },
  studentInfoText: { fontSize: 10, fontWeight: 'bold', marginHorizontal: 10 },
  logo: { width: 60, height: 60, position: 'absolute', right: 17, top: 17, objectFit: 'contain' },
  courseRow: { border: '1.5px solid #000', borderBottomWidth: 0, backgroundColor: '#fff', paddingVertical: 4, paddingHorizontal: 6 },
  courseText: { fontWeight: 'bold', fontSize: 10 },
  tableBorder: { border: '1.5px solid #000', flexDirection: 'row' },
  colLeft: { width: '42%', borderRight: '1.5px solid #000', padding: 8, display: 'flex', flexDirection: 'column' },
  colRight: { width: '58%', padding: 8 },
  sectionHeader: { fontSize: 10, fontWeight: 'bold', marginBottom: 8, textDecoration: 'underline' },
  bulletPoint: { fontSize: 9, marginBottom: 4, lineHeight: 1.2 },
  projectBlock: { marginBottom: 8 },
  projectTitle: { fontSize: 10, fontWeight: 'bold', marginBottom: 3, color: '#000' },
  projectDesc: { fontSize: 9, marginBottom: 4, lineHeight: 1.2, textAlign: 'justify', color: '#222' },
  achievementBlock: { marginTop: 1, flexDirection: 'row', flexWrap: 'wrap' },
  achievementLabel: { fontSize: 9, fontWeight: 'bold', color: '#000', marginRight: 3 },
  achievementText: { fontSize: 9, fontStyle: 'italic', color: '#444', lineHeight: 1.3 },
  imageContainer: { marginVertical: 12, alignItems: 'center' },
  imgPlaceholder: { width: 140, height: 80, backgroundColor: '#eee', marginBottom: 4 },
  imgCaption: { fontSize: 8, fontStyle: 'italic', color: '#555', textAlign: 'center' },
  scoreSection: { marginTop: 5, marginBottom: 10 },
  scoreRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  scoreText: { fontSize: 9, fontWeight: 'bold' },
  remarksBox: { marginTop: 10, paddingTop: 5, borderTop: '1px solid #ccc' },
  remarksText: { fontSize: 9, lineHeight: 1.4, fontFamily: 'Helvetica-Oblique' },
  chartWrapper: { marginTop: 10 },
  chartTitle: { textAlign: 'center', fontSize: 10, fontWeight: 'bold', marginBottom: 5, color: '#44546A' },
  chartBox: { height: 110, borderLeft: '1px solid #999', borderBottom: '1px solid #999', position: 'relative', marginLeft: 18, marginRight: 5 },
  gridLine: { position: 'absolute', left: 0, right: 0, borderBottom: '1px dashed #ddd', height: 1 },
  yLabel: { position: 'absolute', left: -18, fontSize: 7, color: '#666', textAlign: 'right', width: 15 },
  barsContainer: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', height: '100%', paddingHorizontal: 5 },
  bar: { width: 18, backgroundColor: '#5b9bd5' },
  xAxisRow: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 5, marginLeft: 18, marginRight: 5, marginTop: 4 },
  xLabel: { fontSize: 8, textAlign: 'center', fontWeight: 'bold', width: 18 }
});

const ScoreChart = ({ scores }) => {
  const maxScore = 20;
  const minScore = 0;
  const yAxisValues = [0, 5, 10, 15, 20];
  const data = [
    { label: 'Classwork', val: scores.cw },
    { label: 'U', val: scores.understanding },
    { label: 'C', val: scores.creativity },
    { label: 'T', val: scores.teamwork },
    { label: 'A', val: scores.assignment },
  ];
  return (
    <View style={styles.chartWrapper}>
      <Text style={styles.chartTitle}>Grading Criteria / 20</Text>
      <View style={styles.chartBox}>
        {yAxisValues.map((num) => {
           const pct = ((num - minScore) / (maxScore - minScore)) * 100;
           return (
             <React.Fragment key={num}>
               <View style={[styles.gridLine, { bottom: `${pct}%` }]} />
               <Text style={[styles.yLabel, { bottom: `${pct - 3}%` }]}>{num}</Text>
             </React.Fragment>
           );
        })}
        <View style={styles.barsContainer}>
          {data.map((d, i) => {
             const safeValue = Math.max(minScore, Math.min(maxScore, Number(d.val) || 0));
             const heightPct = (safeValue / maxScore) * 100;
             return <View key={i} style={[styles.bar, { height: `${heightPct}%` }]} />;
          })}
        </View>
      </View>
      <View style={styles.xAxisRow}>
         {data.map((d, i) => <Text key={i} style={styles.xLabel}>{d.label}</Text>)}
      </View>
    </View>
  );
};

export const ReportDocument = ({ data }) => {
  const { schoolName, studentName, className, termName, session, scores, remarks, projectDefaults } = data;
  const totalScore = Object.values(scores).reduce((a, b) => a + Number(b), 0);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src="/logo.png" style={styles.logo} />
        
        <View style={styles.header}>
          <Text style={styles.mainTitle}>YOUNG EMPOWERED PROGRAMMER (YEP)</Text>
          <Text style={styles.subTitle}>{(termName || "TERM").toUpperCase()} ASSESSMENT REPORT FOR {schoolName.toUpperCase()}</Text>
          <Text style={styles.subTitle}>ACADEMIC SESSION: {session || "SESSION"}</Text>
          <View style={styles.studentInfoRow}>
            <Text style={styles.studentInfoText}>NAME: {studentName.toUpperCase()}</Text>
            <Text style={styles.studentInfoText}>CLASS: {className.toUpperCase()}</Text>
          </View>
        </View>

        <View style={styles.courseRow}>
            <Text style={styles.courseText}>COURSES: CODING and ROBOTICS</Text>
        </View>

        <View style={styles.tableBorder}>
            <View style={styles.colLeft}>
                <Text style={styles.sectionHeader}>PROJECTS</Text>
                <Text style={{ fontSize: 9, fontWeight: 'bold', marginBottom: 4 }}>Coding:</Text>
                <View style={{ marginBottom: 10 }}>
                    {projectDefaults.projects.map((p, i) => (
                        <Text key={i} style={styles.bulletPoint}>• {p.title}</Text>
                    ))}
                </View>
                <View style={styles.imageContainer}>
                  {projectDefaults.images.map((img, i) => {
                    const cleanTitle = projectDefaults.projects[i]?.title.replace(/\s*\(.*?\)\s*/g, "") || "Project";
                    return (
                      <View key={i} style={{ alignItems: 'center', marginBottom: 8 }}>
                        {/* eslint-disable-next-line jsx-a11y/alt-text */}
                        <Image src={img} style={{ width: 140, height: 80, objectFit: 'contain', backgroundColor: '#eee' }} />
                        <Text style={styles.imgCaption}>Figure {i + 1}. {cleanTitle} Simulation</Text>
                      </View>
                    );
                  })}
                </View>
                <View style={styles.scoreSection}>
                    <View style={styles.scoreRow}>
                        <Text style={styles.scoreText}>Classwork - {scores.cw}</Text>
                        <Text style={styles.scoreText}>Understanding(U) - {scores.understanding}</Text>
                    </View>
                    <View style={styles.scoreRow}>
                        <Text style={styles.scoreText}>Creativity(C) - {scores.creativity}</Text>
                        <Text style={styles.scoreText}>Teamwork(T) - {scores.teamwork}</Text>
                    </View>
                    <View style={styles.scoreRow}>
                        <Text style={styles.scoreText}>Assignment(A) – {scores.assignment}</Text>
                        <Text style={styles.scoreText}>Total - {totalScore}/ 100</Text>
                    </View>
                </View>
                <Text style={{ fontSize: 9, fontWeight: 'bold' }}>Graphical representation</Text>
                <ScoreChart scores={scores} />
            </View>

            <View style={styles.colRight}>
                <Text style={styles.sectionHeader}>OVERVIEWS</Text>
                {projectDefaults.projects.map((p, i) => (
                    <View key={i} style={styles.projectBlock}>
                        <Text style={styles.projectTitle}>{p.title}:</Text>
                        <Text style={styles.projectDesc}>{p.desc}</Text>
                        <View style={styles.achievementBlock}>
                            <Text style={styles.achievementLabel}>Achievement:</Text>
                            <Text style={styles.achievementText}>{p.achievement}</Text>
                        </View>
                    </View>
                ))}
                <View style={styles.remarksBox}>
                    <Text style={styles.sectionHeader}>REMARKS</Text>
                    <Text style={styles.remarksText}>{remarks}</Text>
                </View>
            </View>
        </View>
      </Page>
    </Document>
  );
};
