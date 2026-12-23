import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { APP_CONFIG, appConfigValues as config } from '../../../core/config/environment';
import { TicketDraftsService } from './ticket-drafts.service';

describe('Recuperación de evidencias por archivo', () => {
  let http: HttpTestingController;
  let drafts: TicketDraftsService;
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pending');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: APP_CONFIG, useValue: config }] });
    http = TestBed.inject(HttpTestingController); drafts = TestBed.inject(TicketDraftsService);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); vi.restoreAllMocks(); });
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));

  it('reintenta solo el archivo fallido con el mismo UploadId y sin crear conocimiento', async () => {
    drafts.stage('TCK-1', 'knowledge-1', [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.png', { type: 'image/png' })]);
    const upload = drafts.uploadPending('TCK-1');
    const first = http.expectOne(config.evidencePath);
    expect(first.request.body.get('KnowledgeId')).toBe('knowledge-1');
    expect(first.request.body.get('AssociationType')).toBe('ERROR');
    first.flush({ imageEvidenceId: first.request.body.get('UploadId') }); await settle();
    const second = http.expectOne(config.evidencePath);
    const id = second.request.body.get('UploadId');
    second.error(new ProgressEvent('error'));
    expect(await upload).toContain('1 pendientes');
    expect(drafts.get('TCK-1')?.files.map(item => item.file.name)).toEqual(['b.png']);
    const retry = drafts.uploadPending('TCK-1');
    const request = http.expectOne(config.evidencePath);
    expect(request.request.body.get('UploadId')).toBe(id);
    expect(request.request.body.get('File').name).toBe('b.png');
    request.flush({ imageEvidenceId: id });
    expect(await retry).toBeNull();
    expect(drafts.get('TCK-1')).toBeNull();
    http.expectNone(request => request.url.startsWith(config.knowledgePath));
  });

  it('un envío simultáneo comparte el trabajo pendiente', async () => {
    drafts.stage('TCK-1', 'knowledge-1', [new File(['a'], 'a.png', { type: 'image/png' })]);
    const one = drafts.uploadPending('TCK-1'); const two = drafts.uploadPending('TCK-1');
    expect(one).toBe(two);
    http.expectOne(config.evidencePath).flush({ imageEvidenceId: 'saved' });
    await Promise.all([one, two]);
    expect(drafts.get('TCK-1')).toBeNull();
  });
});
