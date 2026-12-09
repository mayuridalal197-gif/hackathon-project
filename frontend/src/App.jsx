import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  CircleCheck,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Eye,
  FileDown,
  IndianRupee,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Menu,
  Bot,
  Trash2,
  Sparkles,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import { createEventPlan } from './api'
import { getLocalDateString, isValidDateOnly } from './dateUtils'

const eventTypes = ['College Fest', 'Workshop', 'Birthday Party', 'Conference', 'Wedding', 'Corporate Meetup', 'Community Event']
const defaultForm = { eventType: '', eventDate: '', budget: '', guestCount: '' }
const SAVED_PLANS_KEY = 'agent-trio-saved-events'
const TASK_COMPLETION_KEY = 'agent-trio-task-completion'

function formatINR(value) {
  const amount = Number(value) || 0
  const hasPaise = Math.abs(amount - Math.round(amount)) > 0.000001
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: hasPaise ? 2 : 0,
  }).format(amount)
}

function formatDate(value) {
  if (!value) return 'Choose a date'
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function readStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [form, setForm] = useState(defaultForm)
  const [today] = useState(() => getLocalDateString())
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState([])
  const [result, setResult] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [checkedItems, setCheckedItems] = useState(() => {
    const stored = readStorage(TASK_COMPLETION_KEY, {})
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {}
  })
  const [savedPlans, setSavedPlans] = useState(() => {
    const stored = readStorage(SAVED_PLANS_KEY, [])
    return Array.isArray(stored) ? stored : []
  })
  const [checklistFilter, setChecklistFilter] = useState('All')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [toastIsError, setToastIsError] = useState(false)
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(savedPlans))
      localStorage.setItem(TASK_COMPLETION_KEY, JSON.stringify(checkedItems))
    } catch {
      setToast('Could not save your changes in this browser.')
      setToastIsError(true)
    }
  }, [savedPlans, checkedItems])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
  }

  function validate() {
    const nextErrors = {}
    if (!form.eventType) nextErrors.eventType = 'Select an event type.'
    if (!form.eventDate) {
      nextErrors.eventDate = 'Choose an event date.'
    } else if (!isValidDateOnly(form.eventDate)) nextErrors.eventDate = 'Enter a valid event date.'
    else if (form.eventDate < today) nextErrors.eventDate = 'The event date cannot be in the past.'
    if (!form.budget || Number(form.budget) <= 0) nextErrors.budget = 'Enter a valid budget.'
    if (!form.guestCount || Number(form.guestCount) < 1) nextErrors.guestCount = 'Enter at least one guest.'
    else if (!Number.isInteger(Number(form.guestCount))) nextErrors.guestCount = 'Use a whole number.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function submitPlan(event) {
    event.preventDefault()
    setApiError('')
    setToast('')
    if (!validate()) return

    setLoading(true)
    setResult(null)
    setProgress([
      { name: 'Mastermind', text: 'Breaking down tasks and building the schedule', status: 'active' },
      { name: 'Workhorse', text: 'Waiting to allocate budget and checklist', status: 'waiting' },
      { name: "Devil's Advocate", text: 'Waiting for the final risk review', status: 'waiting' },
    ])

    const firstTimer = window.setTimeout(() => {
      setProgress((current) => current.length ? [
        { ...current[0], status: 'complete' },
        { ...current[1], status: 'active' },
        current[2],
      ] : current)
    }, 700)
    const secondTimer = window.setTimeout(() => {
      setProgress((current) => current.length ? [
        current[0],
        { ...current[1], status: 'complete' },
        { ...current[2], status: 'active' },
      ] : current)
    }, 1400)

    try {
      const generatedPlan = await createEventPlan({
        ...form,
        budget: Number(form.budget),
        guestCount: Number(form.guestCount),
      })
      window.clearTimeout(firstTimer)
      window.clearTimeout(secondTimer)
      setResult(generatedPlan)
      setProgress((generatedPlan.agents || []).map((agent) => ({ name: agent.name, text: agent.result, status: 'complete' })))
      setSavedPlans((current) => [generatedPlan, ...current.filter((saved) => saved.id !== generatedPlan.id)])
      setToast('Your event plan is saved in this browser.')
      setToastIsError(false)
      setActiveTab('overview')

      setCheckedItems((current) => {
        const next = { ...current }
        const tasks = generatedPlan.plan.tasks?.length
          ? generatedPlan.plan.tasks
          : generatedPlan.plan.checklist || []
        tasks.forEach((task) => {
          const key = `${generatedPlan.id}:${task.id}`
          next[key] = task.status === 'completed' || Boolean(task.completed)
        })
        return next
      })
    } catch (error) {
      window.clearTimeout(firstTimer)
      window.clearTimeout(secondTimer)
      setApiError(error.message)
      setToastIsError(true)
      setProgress([
        { name: 'Mastermind', text: 'Planning request could not be completed', status: 'error' },
        { name: 'Workhorse', text: error.message, status: 'error' },
        { name: "Devil's Advocate", text: 'Review was not completed', status: 'error' },
      ])
    } finally {
      setLoading(false)
    }
  }

  function toggleTask(planId, taskId) {
    const key = `${planId}:${taskId}`
    setCheckedItems((current) => ({ ...current, [key]: !current[key] }))
  }

  function viewPlan(plan) {
    const details = plan.details || {}
    setForm({
      eventType: details.eventType || '',
      eventDate: details.eventDate || '',
      budget: String(details.budget || ''),
      guestCount: String(details.guestCount || ''),
    })
    setResult(plan)
    setProgress(plan.agents?.map((agent) => ({ ...agent, status: 'complete' })) || [])
    setActiveTab('overview')
    setActivePage('dashboard')
  }

  function deletePlan(planId) {
    setSavedPlans((current) => current.filter((plan) => plan.id !== planId))
    const taskKeyPrefix = `${planId}:`
    setCheckedItems((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => !key.startsWith(taskKeyPrefix)),
    ))
    if (result?.id === planId) setResult(null)
    setToast('Event plan deleted.')
    setToastIsError(false)
  }

  function exportPlan(plan) {
    const blob = new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${(plan.details?.eventType || 'event-plan').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setToast('Event plan exported.')
    setToastIsError(false)
  }

  async function downloadPdf(plan) {
    try {
      const { createEventPdf, getEventPdfFilename } = await import('./pdfExport')
      createEventPdf(plan, checkedItems).save(getEventPdfFilename(plan))
      setToast('Event plan PDF downloaded.')
      setToastIsError(false)
    } catch (error) {
      setToast(error.message || 'Unable to generate the event plan PDF.')
      setToastIsError(true)
    }
  }

  const checklist = useMemo(() => {
    const tasks = []
    savedPlans.forEach((plan) => {
      const sourceTasks = plan.plan?.tasks?.length
        ? plan.plan.tasks
        : (plan.plan?.checklist || []).map((item) => ({
            id: item.id,
            title: item.title,
            owner: item.owner,
            priority: 'Medium',
            due: 'TBD',
            status: item.completed ? 'completed' : 'pending',
          }))
      sourceTasks.forEach((task) => {
        const key = `${plan.id}:${task.id}`
        tasks.push({
          ...task,
          planId: plan.id,
          eventType: plan.details?.eventType || 'Event',
          eventDate: plan.details?.eventDate,
          key,
          completed: Boolean(checkedItems[key]),
        })
      })
    })
    if (checklistFilter === 'Pending') return tasks.filter((task) => !task.completed)
    if (checklistFilter === 'Completed') return tasks.filter((task) => task.completed)
    return tasks
  }, [savedPlans, checkedItems, checklistFilter])

  const allTasks = useMemo(() => savedPlans.flatMap((plan) => {
    const tasks = plan.plan?.tasks?.length
      ? plan.plan.tasks
      : (plan.plan?.checklist || []).map((item) => ({
          id: item.id,
          title: item.title,
          owner: item.owner,
          priority: 'Medium',
          due: 'TBD',
        }))
    return tasks.map((task) => ({ ...task, planId: plan.id }))
  }), [savedPlans])
  const completedAllCount = allTasks.filter((task) => Boolean(checkedItems[`${task.planId}:${task.id}`])).length
  const checklistProgress = allTasks.length ? Math.round((completedAllCount / allTasks.length) * 100) : 0

  const budget = result?.plan?.budget
  const breakdown = budget?.breakdown || []
  const totalBudgetCents = budget ? Math.round(Number(budget.total) * 100) : 0
  const allocatedBudgetCents = breakdown.reduce((sum, item) => sum + Math.round(Number(item.amount || 0) * 100), 0)
  const allocated = allocatedBudgetCents / 100
  const remaining = (totalBudgetCents - allocatedBudgetCents) / 100
  const resultChecklist = result?.plan?.tasks?.length
    ? result.plan.tasks.map((task) => ({ id: task.id, title: task.title, owner: task.owner, completed: Boolean(checkedItems[`${result.id}:${task.id}`]) }))
    : (result?.plan?.checklist || [])
  const checkedCount = resultChecklist.filter((item) => item.completed).length

  const donutGradient = useMemo(() => {
    if (!breakdown.length) return 'conic-gradient(#e8eaf1 0 100%)'
    let cursor = 0
    const segments = breakdown.map((item) => {
      const percentage = budget?.total ? (Number(item.amount) / Number(budget.total)) * 100 : Number(item.percentage || 0)
      const segment = `${item.color || '#6657e8'} ${cursor}% ${cursor + percentage}%`
      cursor += percentage
      return segment
    })
    return `conic-gradient(${segments.join(', ')})`
  }, [breakdown, budget])

  function renderDashboard() {
    return (
      <section className="workspace dashboard-workspace">
        <form className="event-form" onSubmit={submitPlan} noValidate>
          <div className="form-heading">
            <div className="form-icon"><WandSparkles size={20} /></div>
            <div><h2>Event details</h2><p>Tell the trio what you are planning.</p></div>
          </div>
          <label>
            <span>Event type</span>
            <select name="eventType" value={form.eventType} onChange={updateField} className={errors.eventType ? 'invalid' : ''}>
              <option value="">Select an event</option>
              {eventTypes.map((type) => <option value={type} key={type}>{type}</option>)}
            </select>
            {errors.eventType && <small className="field-error">{errors.eventType}</small>}
          </label>
          <label>
            <span>Event date</span>
            <div className="input-with-icon"><CalendarDays size={17} /><input type="date" name="eventDate" min={today} value={form.eventDate} onChange={updateField} className={errors.eventDate ? 'invalid' : ''} aria-invalid={Boolean(errors.eventDate)} aria-describedby={errors.eventDate ? 'event-date-error' : undefined} /></div>
            {errors.eventDate && <small className="field-error" id="event-date-error">{errors.eventDate}</small>}
          </label>
          <div className="form-grid">
            <label>
              <span>Total budget</span>
              <div className="input-with-icon"><IndianRupee size={17} /><input type="number" name="budget" placeholder="50,000" min="1" value={form.budget} onChange={updateField} className={errors.budget ? 'invalid' : ''} /></div>
              {errors.budget && <small className="field-error">{errors.budget}</small>}
            </label>
            <label>
              <span>Guests</span>
              <div className="input-with-icon"><Users size={17} /><input type="number" name="guestCount" placeholder="120" min="1" value={form.guestCount} onChange={updateField} className={errors.guestCount ? 'invalid' : ''} /></div>
              {errors.guestCount && <small className="field-error">{errors.guestCount}</small>}
            </label>
          </div>
          {apiError && <div className="error-banner"><CircleAlert size={18} /><span>{apiError}</span></div>}
          <button className="generate-button" type="submit" disabled={loading}>
            {loading ? <LoaderCircle className="spin" size={18} /> : <Sparkles size={18} />}
            {loading ? 'The trio is planning...' : 'Generate event plan'}
          </button>
        </form>

        <section className="results-panel">
          {!result && !loading && (
            <div className="empty-state">
              <div className="empty-orbit"><div className="empty-icon"><Sparkles size={28} /></div></div>
              <h2>Your event plan will appear here</h2>
              <p>Enter the details to let Mastermind, Workhorse, and Devil&apos;s Advocate build your plan.</p>
              <div className="agent-preview">
                <span><b>M</b> Mastermind</span><ChevronRight size={15} />
                <span><b>W</b> Workhorse</span><ChevronRight size={15} />
                <span><b>D</b> Devil&apos;s Advocate</span>
              </div>
            </div>
          )}
          {loading && (
            <div className="loading-state">
              <div className="loading-agents">
                {progress.map((agent, index) => (
                  <div className={`loading-agent ${agent.status}`} key={agent.name}>
                    <div className="loading-agent-head">
                      {agent.status === 'complete' ? <span className="complete-check">✓</span> : agent.status === 'error' ? <span className="error-number">!</span> : agent.status === 'active' ? <LoaderCircle className="spin" size={19} /> : <span className="waiting-number">{index + 1}</span>}
                      <div><strong>{agent.name}</strong><small>{agent.text}</small></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {result && (
            <div className="dashboard">
              {result.notice && <div className="mode-banner"><CircleAlert size={17} /><span>{result.notice}</span><b>{result.mode === 'demo' ? 'Demo mode' : 'AI mode'}</b></div>}
              <div className="result-heading">
                <div><p>EVENT PLAN</p><h2>{result.plan.eventSummary || `${form.eventType} plan`}</h2></div>
                <div className="result-meta"><span><CalendarDays size={15} /> {formatDate(form.eventDate)}</span><span><Users size={15} /> {form.guestCount} guests</span></div>
              </div>
              <div className="tabs" role="tablist">
                {[['overview', 'Overview'], ['schedule', 'Schedule'], ['budget', 'Budget'], ['checklist', 'Checklist'], ['review', 'AI Review']].map(([id, label]) => (
                  <button type="button" role="tab" aria-selected={activeTab === id} className={activeTab === id ? 'active' : ''} onClick={() => setActiveTab(id)} key={id}>
                    {label}{id === 'checklist' && <span>{checkedCount}/{resultChecklist.length}</span>}
                  </button>
                ))}
              </div>

              {activeTab === 'overview' && (
                <div className="overview-grid">
                  <div className="metric-card"><div className="metric-icon purple"><IndianRupee size={18} /></div><div><span>Total budget</span><strong>{formatINR(budget?.total)}</strong></div></div>
                  <div className="metric-card"><div className="metric-icon green"><IndianRupee size={18} /></div><div><span>Remaining</span><strong>{formatINR(remaining)}</strong></div></div>
                  <div className="metric-card"><div className="metric-icon orange"><ListChecks size={18} /></div><div><span>Tasks</span><strong>{result.plan.tasks?.length || 0}</strong></div></div>
                  <div className="metric-card"><div className="metric-icon pink"><Users size={18} /></div><div><span>Guests</span><strong>{form.guestCount}</strong></div></div>
                  <div className="card task-card">
                    <div className="card-heading"><h3>Priority tasks</h3><button onClick={() => setActiveTab('checklist')}>View checklist</button></div>
                    <div className="task-list">{result.plan.tasks?.slice(0, 5).map((task) => (
                      <div className="task-row" key={task.id}><span className={`priority ${task.priority?.toLowerCase()}`}>{task.priority}</span><div><strong>{task.title}</strong><small>{task.owner} · Due {task.due || 'TBD'}</small></div></div>
                    ))}</div>
                  </div>
                  <div className="card budget-card">
                    <div className="card-heading"><h3>Budget split</h3><button onClick={() => setActiveTab('budget')}>Details</button></div>
                    <div className="budget-preview"><div className="donut" style={{ background: donutGradient }}><div><strong>{formatINR(allocated)}</strong><span>allocated</span></div></div><div className="legend">{breakdown.map((item) => <div key={item.category}><span className="legend-dot" style={{ background: item.color }} /><span>{item.category}</span><b>{item.percentage}%</b></div>)}</div></div>
                  </div>
                </div>
              )}

              {activeTab === 'schedule' && (
                <div className="card schedule-card">
                  <div className="card-heading"><h3>Event-day schedule</h3><span>{formatDate(form.eventDate)}</span></div>
                  <div className="timeline">{result.plan.schedule?.map((slot) => (
                    <div className="timeline-row" key={slot.id}><div className="timeline-time"><strong>{slot.time}</strong><small>{slot.duration}</small></div><div className="timeline-marker"><span /></div><div className="timeline-content"><div><strong>{slot.title}</strong><b>{slot.type}</b></div><small><Clock3 size={14} /> {slot.time} – {slot.endTime}</small></div></div>
                  ))}</div>
                </div>
              )}

              {activeTab === 'budget' && (
                <div className="budget-layout">
                  <div className="card chart-card"><div className="card-heading"><h3>Budget distribution</h3></div><div className="donut large" style={{ background: donutGradient }}><div><strong>{formatINR(budget?.total)}</strong><span>total budget</span></div></div></div>
                  <div className="card budget-detail-card">
                    <div className="card-heading"><h3>Allocation</h3><span>{breakdown.length} categories</span></div>
                    {breakdown.map((item) => <div className="budget-row" key={item.category}><span className="budget-color" style={{ background: item.color }} /><div><strong>{item.category}</strong><div className="budget-bar"><span style={{ width: `${item.percentage}%`, background: item.color }} /></div></div><b>{formatINR(item.amount)}</b></div>)}
                    <div className="remaining-row"><span>Remaining budget</span><strong>{formatINR(remaining)}</strong></div>
                  </div>
                </div>
              )}

              {activeTab === 'checklist' && (
                <div className="card checklist-card">
                  <div className="card-heading"><div><h3>Execution checklist</h3><p>{resultChecklist.length - checkedCount} tasks remaining</p></div><span className="completion-pill">{resultChecklist.length ? Math.round((checkedCount / resultChecklist.length) * 100) : 0}% complete</span></div>
                  <div className="progress-track"><span style={{ width: `${resultChecklist.length ? (checkedCount / resultChecklist.length) * 100 : 0}%` }} /></div>
                  {resultChecklist.map((item) => (
                    <label className={`check-row ${item.completed ? 'checked' : ''}`} key={item.id}><input type="checkbox" checked={item.completed} onChange={() => toggleTask(result.id, item.id)} /><span className="custom-check">{item.completed && '✓'}</span><div><strong>{item.title}</strong><small>{item.owner}</small></div></label>
                  ))}
                </div>
              )}

              {activeTab === 'review' && (
                <div className="review-layout">
                  <div className="card review-summary"><div className={`review-badge ${result.plan.review?.approved ? 'approved' : 'attention'}`}>{result.plan.review?.approved ? '✓' : '!'} </div><div><p>DEVIL&apos;S ADVOCATE</p><h3>{result.plan.review?.approved ? 'Plan approved' : 'Corrections recommended'}</h3><span>{result.plan.review?.summary}</span></div></div>
                  <div className="card issues-card"><div className="card-heading"><h3>Review findings</h3><span>{result.plan.review?.issues?.length || 0} items</span></div>{result.plan.review?.issues?.map((issue, index) => <div className="issue-row" key={`${issue.category}-${index}`}><span className={`issue-severity ${issue.severity}`}>{issue.severity}</span><div><strong>{issue.category}</strong><p>{issue.message}</p></div></div>)}{!result.plan.review?.issues?.length && <p className="no-issues">No issues found. Your plan is ready to execute.</p>}</div>
                </div>
              )}
            </div>
          )}
        </section>
      </section>
    )
  }

  function renderSavedEvents() {
    return (
      <section className="page-container">
        <div className="page-heading"><div><p>YOUR WORKSPACE</p><h2>My Events</h2><span>{savedPlans.length} saved {savedPlans.length === 1 ? 'event' : 'events'}</span></div></div>
        {!savedPlans.length ? (
          <div className="feature-empty"><div className="feature-empty-icon"><CalendarDays size={28} /></div><h3>No saved events yet</h3><p>Create your first event plan and it will appear here automatically.</p><button onClick={() => setActivePage('dashboard')}>Create an event</button></div>
        ) : (
          <div className="event-card-grid">{savedPlans.map((plan, index) => (
            <article className="event-card" key={plan.id}>
              <div className={`event-card-accent accent-${index % 4}`} />
              <div className="event-card-header"><span className="event-type-icon"><CalendarDays size={18} /></span><span className={plan.mode === 'demo' ? 'mode-chip demo' : 'mode-chip'}>{plan.mode === 'demo' ? 'Demo plan' : 'AI plan'}</span></div>
              <h3>{plan.details?.eventType || 'Event'}</h3>
              <p className="event-summary">{plan.plan?.eventSummary || 'AI-generated event plan'}</p>
              <div className="event-card-meta"><span><CalendarDays size={14} />{formatDate(plan.details?.eventDate)}</span><span><Users size={14} />{plan.details?.guestCount} guests</span></div>
              <div className="event-budget"><span>Total budget</span><strong>{formatINR(plan.details?.budget)}</strong></div>
              <div className="event-card-actions"><button className="view-button" onClick={() => viewPlan(plan)}><Eye size={15} /> View plan</button><button className="icon-button" title="Export plan" aria-label="Export plan as JSON" onClick={() => exportPlan(plan)}><Download size={16} /></button><button className="icon-button" title="Download PDF" aria-label={`Download PDF for ${plan.details?.eventType || 'event'}`} onClick={() => downloadPdf(plan)}><FileDown size={16} /></button><button className="icon-button delete" title="Delete plan" aria-label={`Delete ${plan.details?.eventType || 'event'}`} onClick={() => deletePlan(plan.id)}><Trash2 size={16} /></button></div>
            </article>
          ))}</div>
        )}
      </section>
    )
  }

  function renderChecklists() {
    const baseTasks = checklist
    const completedCount = baseTasks.filter((task) => task.completed).length
    const filterProgress = checklistProgress
    const eventProgress = savedPlans.map((plan) => {
      const tasks = plan.plan?.tasks?.length
        ? plan.plan.tasks
        : (plan.plan?.checklist || []).map((item) => ({ id: item.id }))
      const complete = tasks.filter((task) => checkedItems[`${plan.id}:${task.id}`]).length
      return {
        id: plan.id,
        name: plan.details?.eventType || 'Event',
        complete,
        total: tasks.length,
        percentage: tasks.length ? Math.round((complete / tasks.length) * 100) : 0,
      }
    })
    return (
      <section className="page-container">
        <div className="page-heading checklist-heading"><div><p>EXECUTION CENTER</p><h2>Checklists</h2><span>Track tasks across every saved event</span></div><div className="overall-progress"><div><span>Overall progress</span><strong>{checklistProgress}%</strong></div><div className="progress-track"><span style={{ width: `${checklistProgress}%` }} /></div></div></div>
        {!allTasks.length ? (
          <div className="feature-empty"><div className="feature-empty-icon"><ListChecks size={28} /></div><h3>No checklist tasks yet</h3><p>Generate or save an event plan to populate your task checklist.</p><button onClick={() => setActivePage('dashboard')}>Create an event</button></div>
        ) : (
          <>
            <div className="checklist-overview">
              <article className="checklist-stat"><span className="checklist-stat-icon violet"><ListChecks size={17} /></span><div><span>All tasks</span><strong>{allTasks.length}</strong></div></article>
              <article className="checklist-stat"><span className="checklist-stat-icon mint"><CircleCheck size={17} /></span><div><span>Completed</span><strong>{completedAllCount}</strong></div></article>
              <article className="checklist-stat"><span className="checklist-stat-icon amber"><Clock3 size={17} /></span><div><span>Remaining</span><strong>{allTasks.length - completedAllCount}</strong></div></article>
            </div>
            <section className="event-progress-section" aria-label="Progress by event">
              <div className="section-title"><h3>Progress by event</h3><span>{eventProgress.length} {eventProgress.length === 1 ? 'event' : 'events'}</span></div>
              <div className="event-progress-grid">{eventProgress.map((event) => (
                <article className="event-progress-card" key={event.id}>
                  <div><strong>{event.name}</strong><span>{event.complete} / {event.total} tasks</span></div>
                  <b>{event.percentage}%</b>
                  <div className="progress-track"><span style={{ width: `${event.percentage}%` }} /></div>
                </article>
              ))}</div>
            </section>
            <div className="checklist-page-card">
              <div className="checklist-toolbar"><div className="filter-tabs" role="group" aria-label="Filter tasks">{['All', 'Pending', 'Completed'].map((filter) => <button key={filter} className={checklistFilter === filter ? 'active' : ''} aria-pressed={checklistFilter === filter} onClick={() => setChecklistFilter(filter)}>{filter}</button>)}</div><span>{completedCount} of {baseTasks.length} shown completed</span></div>
              <div className="checklist-list">
                {baseTasks.map((task) => (
                  <label className={`task-check-row ${task.completed ? 'checked' : ''}`} key={`${task.planId}:${task.id}`}>
                    <input type="checkbox" checked={task.completed} onChange={() => toggleTask(task.planId, task.id)} aria-label={`Mark ${task.title} ${task.completed ? 'pending' : 'complete'}`} />
                    <span className="custom-check">{task.completed && '✓'}</span>
                    <div className="task-check-main"><strong>{task.title}</strong><span className="task-context"><span className="event-label">{task.eventType}</span><span className="agent-pill"><Bot size={12} />{task.owner || 'Agent'}</span></span></div>
                    <span className={`priority ${task.priority?.toLowerCase()}`}>{task.priority || 'Medium'}</span>
                    <span className="due-date"><Clock3 size={13} />{task.due || 'TBD'}</span>
                  </label>
                ))}
                {!baseTasks.length && <div className="filter-empty"><X size={20} /><span>No {checklistFilter.toLowerCase()} tasks.</span></div>}
              </div>
              <div className="checklist-footer"><span>{baseTasks.filter((task) => task.completed).length} completed</span><span>{baseTasks.filter((task) => !task.completed).length} remaining</span><div className="progress-track"><span style={{ width: `${filterProgress}%` }} /></div></div>
            </div>
          </>
        )}
      </section>
    )
  }

  const topTitle = activePage === 'dashboard' ? 'Plan a memorable event' : activePage === 'events' ? 'My Events' : 'Execution Checklists'
  const topEyebrow = activePage === 'dashboard' ? 'AI EVENT PLANNER' : 'AGENT TRIO WORKSPACE'

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="drawer-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''}`} id="primary-navigation">
        <div className="brand"><div className="brand-mark"><Sparkles size={18} /></div><div><strong>Agent Trio</strong><span>Event AI</span></div></div>
        <button className="drawer-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={18} /></button>
        <nav className="side-nav" aria-label="Main navigation">
          <button aria-current={activePage === 'dashboard' ? 'page' : undefined} className={`nav-item ${activePage === 'dashboard' ? 'active' : ''}`} onClick={() => { setActivePage('dashboard'); setMobileNavOpen(false) }}><LayoutDashboard size={19} /><span>Dashboard</span></button>
          <button aria-current={activePage === 'events' ? 'page' : undefined} className={`nav-item ${activePage === 'events' ? 'active' : ''}`} onClick={() => { setActivePage('events'); setMobileNavOpen(false) }}><CalendarDays size={19} /><span>My Events</span>{savedPlans.length > 0 && <b>{savedPlans.length}</b>}</button>
          <button aria-current={activePage === 'checklists' ? 'page' : undefined} className={`nav-item ${activePage === 'checklists' ? 'active' : ''}`} onClick={() => { setActivePage('checklists'); setMobileNavOpen(false) }}><ListChecks size={19} /><span>Checklists</span></button>
        </nav>
        <div className="agent-status-card">
          <div className="status-heading"><span>AI Agent Status</span><span className={`status-label ${loading ? 'working' : progress.some((agent) => agent.status === 'error') ? 'failed' : 'ready'}`}>{loading ? 'Working' : progress.some((agent) => agent.status === 'error') ? 'Needs attention' : 'Ready'}</span></div>
          {progress.length ? progress.map((item) => (
            <div className="mini-agent" key={item.name}><span className={`agent-dot ${item.status}`} /><div><strong>{item.name}</strong><small>{item.status === 'complete' ? 'Complete' : item.status === 'active' ? 'Working' : item.status === 'error' ? 'Error' : 'Standby'}</small></div>{item.status === 'complete' && <CircleCheck size={14} className="agent-complete-icon" />}</div>
          )) : <p className="standby-text">Ready for a new event plan</p>}
        </div>
      </aside>
      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu-button" aria-label="Open navigation" aria-expanded={mobileNavOpen} aria-controls="primary-navigation" onClick={() => setMobileNavOpen(true)}><Menu size={19} /></button>
          <div className="topbar-title"><p className="eyebrow">{topEyebrow}</p><h1>{topTitle}</h1>{activePage === 'dashboard' && <span>Thoughtful planning, powered by your three-agent team.</span>}</div>
          {activePage === 'dashboard' && result && <button className="export-button" onClick={() => exportPlan(result)}><Download size={17} /> Export plan</button>}
        </header>
        {activePage === 'dashboard' && renderDashboard()}
        {activePage === 'events' && renderSavedEvents()}
        {activePage === 'checklists' && renderChecklists()}
      </main>
      {toast && <div className={`toast ${toastIsError ? 'error' : ''}`} role="status" aria-live="polite"><CircleCheck size={18} /><span>{toast}</span><button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button></div>}
    </div>
  )
}

export default App
